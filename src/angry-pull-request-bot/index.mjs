// import { Octokit, App } from "octokit";

export const handler = async (_event) => {};

// import { toWords } from "number-to-words";

// const client = github.client(process.env.GITHUB_API_TOKEN)
// client.requestDefaults['headers']['Accept'] = 'application/vnd.github.shadow-cat-preview+json'
// const prx = client.org('PRX')
// const pri = client.org('PublicRadioInternational')

// async function pageRepos(org, page = 1, acc = []) {
//   const result = await org.reposAsync({per_page: 100, page: page})
//   if (result && result[0].length > 0) {
//     return pageRepos(org, page + 1, acc.concat(result[0]))
//   } else {
//     return acc.concat(result[0])
//   }
// }

// async function getAllRepos(since) {
//   const [repos1, repos2] = await Promise.all([pageRepos(prx), pageRepos(pri)])
//   const repos = repos1.concat(repos2)
//   return repos.filter(repo => new Date(repo.pushed_at) >= since)
// }

// async function getOpenPullRequests() {
//   const oneMonthAgo = new Date(Date.now() - 30 * 24 * 3600 * 1000)
//   const repos = await getAllRepos(oneMonthAgo)
//   console.log(`  searching ${repos.length} repos`)

//   // load open pull requests in parallel
//   const results = await Promise.all(repos.map(async (r) => {
//     return (await client.repo(r.full_name).prsAsync())[0]
//   }))
//   const pulls = [].concat.apply([], results).filter(p => !p.draft)
//   console.log(`  found ${pulls.length} pull requests`)

//   // filter pull requests with a recent commit or comment
//   const good = await Promise.all(pulls.map(p => findReasonToIgnore(p)))

//   return good.filter(p => p).sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
// }

// async function findReasonToIgnore(pull) {
//   const repo = client.repo(pull.head.repo.full_name)
//   const pr = client.pr(pull.head.repo.full_name, pull.number)
//   const title = pull.title || ''
//   const body = pull.body || ''
//   if (title.match(/WIP/) || body.match(/WIP/) || body.match(/:construction:/)) {
//     pull.reason = 'WIP'
//   } else if (title.match(/HOLD/) || body.match(/^HOLD/)) {
//     pull.reason = 'HOLD'
//   } else {
//     let reviews = []
//     try {
//       reviews = (await pr.reviewsAsync())[0]
//         .filter(r => r.user.login !== 'houndci-bot')
//         .filter(r => r.user.login !== pull.user.login)
//     } catch (err) {}
//     if (reviews.length === 0) {
//       if (pull.requested_reviewers.length === 0) {
//         pull.reason = 'NOREVIEWER'
//       } else {
//         pull.reason = 'NOREVIEW'
//       }
//     } else {
//       const fourHoursAgo = new Date(Date.now() - 4 * 3600 * 1000)
//       const reviewedAt = reviews.map(r => new Date(r.submitted_at)).sort()[0]
//       const updatedAt = new Date(pull.updated_at)
//       if (reviewedAt < fourHoursAgo && updatedAt < fourHoursAgo) {
//         pull.reason = 'STALE'
//         pull.reviews = reviews
//       } else {
//         pull.reason = 'OKAY'
//       }
//     }
//   }
//   return pull
// }

// function angryMessage(num, msg) {
//   if (num === 1) {
//     return `There is *ONE* pull request ${msg}`
//   } else {
//     const word = converter.toWords(num).toUpperCase()
//     return `There are *${word}* pull requests ${msg}`
//   }
// }

// function makeSlackFields(pulls, color = 'danger') {
//   return pulls.map(p => {
//     let fields = [{value: `*<${p.html_url}|${p.head.repo.name}#${p.number}>* ${p.title}`}]
//     if (p.user) {
//       fields.push({value: `Opened by *${p.user.login}* on ${p.created_at.split('T')[0]}`})
//     }
//     if (p.reviews && p.reviews.length) {
//       let logins = {}
//       p.reviews.forEach(r => logins[r.user.login] = true)
//       const revs = Object.keys(logins).map(login => `*${login}*`)
//       fields.push({value: `Reviewers: ${revs.join(' ')}`})
//     } else if (p.requested_reviewers && p.requested_reviewers.length) {
//       const revs = p.requested_reviewers.map(r => `*${r.login}*`)
//       fields.push({value: `Reviewers: ${revs.join(' ')}`})
//     }
//     return {color, fields}
//   })
// }

// function wait(milliseconds) {
//   return new Promise(r => setTimeout(r, milliseconds))
// }

// function slackSend(data) {
//   if (process.env.DEBUG) {
//     console.log(JSON.stringify(data))
//     return Promise.resolve(false)
//   } else {
//     return slack.send(data)
//   }
// }

// console.log('Looking for open pull requests')
// async function work() {
//   const pulls = await getOpenPullRequests()
//   pulls.forEach(p => {
//     console.log(`    ${p.created_at.split('T')[0]} - ${p.head.repo.name}#${p.number} - ${p.reason}`)
//   })

//   console.log('Messaging to slack')
//   const noReviewer = pulls.filter(p => p.reason === 'NOREVIEWER')
//   const noReviews = pulls.filter(p => p.reason === 'NOREVIEW')
//   const isStale = pulls.filter(p => p.reason === 'STALE')
//   const hasAny = noReviewer.length || noReviews.length || isStale.length

//   if (noReviewer.length) {
//     await slackSend({
//       text: angryMessage(noReviewer.length, 'with no reviewer!'),
//       attachments: makeSlackFields(noReviewer, 'danger')
//     })
//     await wait(1000)
//   }

//   if (noReviews.length) {
//     await slackSend({
//       text: angryMessage(noReviews.length, 'waiting for review!'),
//       attachments: makeSlackFields(noReviews, 'warning')
//     })
//     await wait(1000)
//   }

//   if (isStale.length) {
//     await slackSend({
//       text: angryMessage(isStale.length, 'starting to look lonely!'),
//       attachments: makeSlackFields(isStale, '#638d96')
//     })
//     await wait(1000)
//   }

//   if (hasAny) {
//     const messages = [
//       `Do everything to the best of your abilities. If you aren't very good at anything, then you will never get anywhere and will be forgotten.`,
//       `Money doesn't equal success unless you sell stuff on a webpage and get money you don't expect and buy things you don't need.`,
//       `If the word 'quit' isn't in your vocabulary, how are you going to give up?!?`,
//       `Never do right the first time what you can put off until tomorrow.`,
//       `When opportunity knocks, don't answer the door. Wait until cartoons are over.`,
//       `Don't just complain, flail your arms around and yell a lot. People don't handle volatility well.`,
//       `If at first you don't succeed, hell... you didn't need that cheese sauce anyway.`,
//       `If there is light at the end of the tunnel, you are about to get hit by an F-ing train. RUN!!!!!`,
//       `Imagination is the agenda for the unmotivated and the unintelligible. Lower your expectations and life is much easier.`,
//       `Dreams are goals that probably won't happen. So, keep playing 'pick 6' lottery!!`,
//       `Transfer your fear to anger. You will scare people that way and get free stuff sometimes.`,
//       `As you aspire to inspire, you must perspire by the fire before you retire and expire... like in a tire and green eggs and ham and stuff.`,
//       `Anything is possible if you have a lot of money or you are really charming.`,
//       `For every ailment, there is a stronger narcotic.`,
//       `People are like candles.`,
//       `If money can't buy happiness, than why are rich people happy?`,
//       `Why isn't phonetic spelled phonetically?`,
//     ]
//     //await slackSend({text: messages[Math.floor(Math.random() * messages.length)]})
//   }

//   console.log('Done')
// }

// exports.handler = async function() {
//   return work().catch(e => {
//     console.error(e)
//     throw e
//   })
// }
