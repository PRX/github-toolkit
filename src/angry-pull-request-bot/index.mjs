/** @import { ScheduledEvent } from "aws-lambda" */

import {
  EventBridgeClient,
  PutEventsCommand,
} from "@aws-sdk/client-eventbridge";
import { App } from "octokit";

/**
 * @typedef {object} Review
 * @property {"APPROVED" | "CHANGES_REQUESTED" | "COMMENTED" | "DISMISSED" | "PENDING"} state
 * @property {{ login: string } | null} author
 * @property {string | null} submittedAt
 */

/**
 * @typedef {object} PullRequestNode
 * @property {number} number
 * @property {string} title
 * @property {string} url
 * @property {string} createdAt
 * @property {{ nameWithOwner: string }} repository
 * @property {{ login: string } | null} author
 * @property {string} headRefName
 * @property {string} baseRefName
 * @property {"APPROVED" | "CHANGES_REQUESTED" | "REVIEW_REQUIRED" | null} reviewDecision
 * @property {{ totalCount: number } | null} reviewRequests
 * @property {{ nodes: Review[] } | null} latestOpinionatedReviews
 */

const eventbridge = new EventBridgeClient();

/**
 * @param {ScheduledEvent} _event
 */
export const handler = async (_event) => {
  const app = new App({
    appId: 311508,
    // If the envar is added directly to the Lambda function it will
    // probably look like:
    // -----BEGIN RSA PRIVATE KEY-----\nMIIEo…
    // with the newlines replaced with literal "\n".
    // Those will be replaced with real newlines below.
    // If the envar is added via CloudFormation or AWS SAM, it will
    // maintain actual newlines and the `replace` will be a no-op.
    // When generating a private key for a GitHub app, it will download a
    // .pem file. The contents of that file is the private key.
    privateKey: process.env.GITHUB_APP_PRIVATE_KEY.replace(/\\n/g, "\n"),
  });

  const octokit = await app.getInstallationOctokit(35826410);

  /** @type {{ search: { nodes: PullRequestNode[] } }} */
  const { search } = await octokit.graphql.paginate(
    `query ($q: String!, $cursor: String) {
      search(query: $q, type: ISSUE, first: 100, after: $cursor) {
        nodes {
          ... on PullRequest {
            number
            title
            url
            createdAt
            repository { nameWithOwner }
            author { login }
            headRefName
            baseRefName
            reviewDecision
            reviewRequests { totalCount }
            latestOpinionatedReviews(first: 20) {
              nodes { state author { login } submittedAt }
            }
          }
        }
        pageInfo { hasNextPage endCursor }
      }
    }`,
    { q: "org:PRX is:pr is:open draft:false" },
  );

  const DAY_MS = 24 * 60 * 60 * 1000;
  const now = Date.now();
  const staleThreshold = Date.now() - 24 * 60 * 60 * 1000;

  const openReadyPrs = search.nodes;

  const openReadyDependabotPrs = openReadyPrs.filter((pr) =>
    ["dependabot", "dependabot[bot]"].includes(pr.author.login),
  );
  const openReadyStaleDependabotPrs = openReadyDependabotPrs.filter(
    (pr) =>
      !pr.latestOpinionatedReviews?.nodes.some(
        (r) => r.submittedAt && Date.parse(r.submittedAt) > staleThreshold,
      ),
  );

  const openReadyHumanPrs = openReadyPrs.filter(
    (pr) => !["dependabot", "dependabot[bot]"].includes(pr.author.login),
  );
  const openReadyHumanPrsWithoutReviewers = openReadyHumanPrs.filter(
    (pr) => pr?.reviewRequests?.totalCount === 0,
  );
  const openReadyHumanPrsWithReviewers = openReadyHumanPrs.filter(
    (pr) => pr?.reviewRequests?.totalCount > 0,
  );
  const openReadyApprovedHumanPrs = openReadyHumanPrs.filter((pr) =>
    pr.latestOpinionatedReviews?.nodes.some((r) => r.state === "APPROVED"),
  );
  const openReadyStaleHumanPrsWithReviewers =
    openReadyHumanPrsWithReviewers.filter(
      (pr) =>
        !pr.latestOpinionatedReviews?.nodes.some(
          (r) => r.submittedAt && Date.parse(r.submittedAt) > staleThreshold,
        ),
    );

  await eventbridge.send(
    new PutEventsCommand({
      Entries: [
        {
          Source: "org.prx.cloudtrail-toolkit",
          DetailType: "Slack Message Relay Message Payload",
          Detail: JSON.stringify({
            channel: "CHZTAGBM2", // #sandbox2
            username: "angry-pull-request-bot",
            icon_emoji: ":robot_face:",
            blocks: [
              {
                type: "data_table",
                caption: "Open and ready-for-review pull requests",
                page_size: 100,
                rows: [
                  [
                    {
                      type: "raw_text",
                      text: "🤖",
                    },
                    {
                      type: "raw_text",
                      text: "✅",
                    },
                    {
                      type: "raw_text",
                      text: "Pull Request",
                    },
                    {
                      type: "raw_text",
                      text: "Age",
                    },
                    {
                      type: "raw_text",
                      text: "Authur",
                    },
                    {
                      type: "raw_text",
                      text: "Title",
                    },
                    {
                      type: "raw_text",
                      text: "Visit",
                    },
                  ],
                  ...openReadyPrs.map((pr) => [
                    {
                      type: "raw_text",
                      text: pr.author.login === "dependabot" ? "🤖" : " ",
                    },
                    {
                      type: "raw_text",
                      text: pr.latestOpinionatedReviews?.nodes.some(
                        (r) => r.state === "APPROVED",
                      )
                        ? "✅"
                        : " ",
                    },
                    {
                      type: "raw_text",
                      text: `${pr.repository.nameWithOwner.replace("PRX/", "")}#${pr.number}`,
                    },
                    {
                      type: "raw_number",
                      value: Math.floor(
                        (now - Date.parse(pr.createdAt)) / DAY_MS,
                      ),
                      text: `${Math.floor((now - Date.parse(pr.createdAt)) / DAY_MS)} days`,
                    },
                    {
                      type: "raw_text",
                      text: pr.author.login,
                    },
                    {
                      type: "raw_text",
                      text: pr.title,
                    },
                    {
                      type: "action_cell",
                      element: {
                        type: "button",
                        url: pr.url,
                        text: {
                          type: "plain_text",
                          text: "Open",
                        },
                      },
                    },
                  ]),
                ],
              },
              {
                type: "layout",
                label: "Report Summary",
                is_label_visible: false,
                grid_lines: "none",
                rows: [
                  {
                    items: [
                      {
                        width: "standard",
                        block: {
                          type: "container",
                          has_header_divider: true,
                          title: {
                            type: "plain_text",
                            text: "Dependabot",
                            emoji: true,
                          },
                          child_blocks: [
                            {
                              type: "header",
                              level: 1,
                              text: {
                                type: "plain_text",
                                text: `${openReadyDependabotPrs.length} Open`,
                                emoji: true,
                              },
                            },
                            {
                              type: "header",
                              level: 1,
                              text: {
                                type: "plain_text",
                                text: `${openReadyStaleDependabotPrs.length} Lonely`,
                                emoji: true,
                              },
                            },
                          ],
                        },
                      },

                      {
                        width: "standard",
                        block: {
                          type: "container",
                          has_header_divider: true,
                          title: {
                            type: "plain_text",
                            text: "Open PRs",
                            emoji: true,
                          },
                          child_blocks: [
                            {
                              type: "header",
                              level: 1,
                              text: {
                                type: "plain_text",
                                text: `${openReadyHumanPrsWithoutReviewers.length} No Reviewer`,
                                emoji: true,
                              },
                            },
                            {
                              type: "header",
                              level: 1,
                              text: {
                                type: "plain_text",
                                text: `${openReadyHumanPrs.length} Total`,
                                emoji: true,
                              },
                            },
                            {
                              type: "header",
                              level: 1,
                              text: {
                                type: "plain_text",
                                text: `${openReadyApprovedHumanPrs.length} Approved`,
                                emoji: true,
                              },
                            },
                          ],
                        },
                      },
                      {
                        width: "standard",
                        block: {
                          type: "container",
                          has_header_divider: true,
                          title: {
                            type: "plain_text",
                            text: "With Reviewers",
                            emoji: true,
                          },
                          child_blocks: [
                            {
                              type: "header",
                              level: 1,
                              text: {
                                type: "plain_text",
                                text: `${openReadyHumanPrsWithReviewers.length} Total`,
                                emoji: true,
                              },
                            },
                            {
                              type: "header",
                              level: 1,
                              text: {
                                type: "plain_text",
                                text: `${openReadyStaleHumanPrsWithReviewers.length} Lonely`,
                                emoji: true,
                              },
                            },
                          ],
                        },
                      },
                    ],
                  },
                ],
              },
              {
                type: "context",
                elements: [
                  {
                    type: "mrkdwn",
                    text: "Dependabot PRs are excluded from most sections.",
                  },
                ],
              },
            ],
          }),
        },
      ],
    }),
  );
};
