import { useEffect, useRef, useState } from 'react'
import { RotateCcw, Send, Sparkles, X } from 'lucide-react'
import { timestampValue } from '../utils/dateTime'

const quickQuestions = ['Guide me around SIEM AI', 'How do I upload logs?', 'How do I review an alert?']
const pageQuestions = {
  overview: ['Explain severity distribution', 'What do graph nodes and relationships mean?', 'Show me critical alerts'],
  ingestion: ['How many logs are in this file?', 'What does skipped logs mean?', 'How do I delete an upload?'],
  alerts: ['Show critical alerts', 'How do I change alert status?', 'Explain recommended resolution'],
  graph: ['What are graph nodes?', 'Why are relationships counted?', 'Open Overview'],
  mitre: ['What is MITRE ATT&CK?', 'Explain T1110', 'Open Alert Queue'],
  feedback: ['How do I submit feedback?', 'Can I attach a screenshot?', 'Open Admin'],
  settings: ['How do I change theme?', 'What does compact mode do?', 'Open Overview'],
  account: ['How do I update my profile?', 'How do I sign out?', 'Open Settings'],
  admin: ['Where can I review feedback?', 'Open Feedback', 'Open Overview'],
  spam: ['How do I scan a file?', 'What does a spam result mean?', 'Open Log Ingestion'],
}

const followUpQuestions = (question, page) => {
  const prompt = question.toLowerCase()
  if (/critical|severity|high/.test(prompt)) return ['Explain severity levels', 'Show alert categories', 'Open Alert Queue']
  if (/graph|node|relationship|neo4j/.test(prompt)) return ['Explain graph counts', 'How is the graph filtered?', 'Open Graph Investigation']
  if (/upload|log|file|ingest/.test(prompt)) return ['Show selected file totals', 'How are alerts generated?', 'Open Log Ingestion']
  if (/alert|threat|resolution|status/.test(prompt)) return ['Show critical alerts', 'How do I change status?', 'Open Alert Queue']
  return pageQuestions[page] || quickQuestions
}

const pageForNavigationRequest = question => {
  const prompt = question.toLowerCase()
  if (!/\b(open|go to|take me|navigate|kholo|khul|dikhao|le chalo)\b/.test(prompt)) return null
  if (/overview|dashboard/.test(prompt)) return ['overview', 'Overview']
  if (/log ingestion|upload/.test(prompt)) return ['ingestion', 'Log Ingestion']
  if (/alert queue|alerts/.test(prompt)) return ['alerts', 'Alert Queue']
  if (/graph investigation|knowledge graph|graph/.test(prompt)) return ['graph', 'Graph Investigation']
  if (/attack framework|mitre|att&ck/.test(prompt)) return ['mitre', 'Attack Framework']
  if (/spam watch|spam scan/.test(prompt)) return ['spam', 'Spam Watch']
  if (/feedback/.test(prompt)) return ['feedback', 'Feedback']
  if (/admin/.test(prompt)) return ['admin', 'Admin']
  if (/settings|theme/.test(prompt)) return ['settings', 'Settings']
  if (/account|profile/.test(prompt)) return ['account', 'Account Center']
  return null
}

const projectAnswers = [
  { match: /how (?:do i|can i|to) analyse|how (?:do i|can i|to) analyze|uploaded file.*(?:analyse|analyze)/, answer: 'To analyse an uploaded file, open Log Ingestion and click the filename in Uploaded files. SIEM AI opens Spam Watch with that upload selected, where you can review or scan its stored logs.', answerHi: 'Uploaded file analyse karne ke liye Log Ingestion mein Uploaded files ke andar us file ke naam par click karein. SIEM AI Spam Watch mein wahi upload select karega, jahan aap stored logs review ya scan kar sakti hain.' },
  { match: /how .*compact|compact interface.*(?:use|work|mean)|reduce spacing/, answer: 'Compact interface is in Settings → Appearance. Turn it on to reduce spacing in dashboard panels, cards, and rows so more content fits on screen. The preference is saved in this browser.', answerHi: 'Settings → Appearance mein Compact interface on karein. Isse dashboard panels, cards aur rows ki spacing kam hoti hai, taaki screen par zyada content dikhe. Ye preference isi browser mein save hoti hai.' },
  { match: /light mode|dark mode|theme change|change.*theme|color theme/, answer: 'Open Settings → Appearance and choose Light or Dark. The theme applies immediately and is saved in this browser.', answerHi: 'Settings → Appearance mein Light ya Dark choose karein. Theme turant apply hoti hai aur isi browser mein save hoti hai.' },
  { match: /review.*alert|alert.*details|event details|alert queue.*use|alert status|status.*alert/, answer: 'In Alert Queue, select Actions on an alert row to open its details. To change its status, press Action and choose Open, Investigating, Confirmed threat, False positive, or Resolved.', answerHi: 'Alert Queue mein row ke Actions button se details kholiye. Status badalne ke liye Action dabakar Open, Investigating, Confirmed threat, False positive ya Resolved chuniye.' },
  { match: /what.*mitre|mitre.*what|what.*att&ck|mitre.*framework|brute.?force.*technique|technique.*id|t1110|brute.?force.*mitre|mitre.*brute.?force/, answer: 'MITRE ATT&CK maps detected activity to attacker tactics and techniques. For example, brute_force maps to T1110 Brute Force under the Credential Access tactic. Alert details show a mapping when one is available.', answerHi: 'MITRE ATT&CK detected activity ko attacker tactics aur techniques se map karta hai. Example: brute_force, T1110 Brute Force technique se map hota hai jo Credential Access tactic mein hai. Mapping available ho to alert details mein dikhegi.' },
  { match: /app kya hai|siem ai kya|app kaise kaam|app ko kaise use|mujhe guide|guide karo|app samjhao/, answer: 'SIEM AI security logs analyse karke alerts review karne ka workspace hai. Shuru karne ke liye Log Ingestion mein CSV/LOG/TXT upload karein; Alert Queue mein detections investigate karein; Spam Watch mein selected file scan karein; MITRE ATT&CK mein technique mappings dekhein. Aap jis screen par hain uska naam ya screenshot/error bhejein, main uske exact steps bataunga.' },
  { match: /how (?:does|do) (?:this|the) app work|what is this app/, answer: 'SIEM AI is a security monitoring workspace. Upload a log file in Log Ingestion, review generated detections in Alert Queue, scan selected uploads in Spam Watch, and explore technique mappings in MITRE ATT&CK. Ask me about any section or paste an error and I can explain what to do next.' },
  { match: /(?:process|workflow|steps?).{0,35}(?:log )?ingestion|(?:log )?ingestion.{0,35}(?:process|workflow|steps?)|how does log ingestion work|ingestion ka process|log ingest kaise kaam/, answer: 'Log ingestion ka flow: 1) Log Ingestion mein CSV, LOG ya TXT file select karein. 2) Upload dabayein. 3) SIEM file ko parse/validate karke log records store karta hai. 4) Detection rules aur ML analysis records check karte hain aur matches par alerts bante hain. 5) Uploaded files mein counts dekhein; Alert Queue mein alerts review karein. File ko detail mein analyse karne ke liye Uploaded files mein uske naam par click karein.', answerEn: 'Log ingestion flow: 1) Open Log Ingestion and choose a CSV, LOG, or TXT file. 2) Click Upload. 3) SIEM parses and validates the file, then stores its log records. 4) Detection rules and ML analysis evaluate the records and create alerts for matches. 5) Check file counts in Uploaded files and review alerts in Alert Queue. Click the filename in Uploaded files to analyse that upload.' },
  { match: /alert kaise dekhe|alert ki detail|status kaise badle|alert status change/, answer: 'Alert Queue kholiye → alert row ke Actions button par click kijiye. Event details mein Action dabakar status option chuniye. MITRE mapping available ho to details mein dikh jayegi.' },
  { match: /file upload kaise|logs? upload kaise|file analyse|file analyze|uploaded file.*analyse|uploaded file.*analyze/, answer: 'Log Ingestion → Browse files se CSV, LOG ya TXT choose kijiye → Upload dabaiye. Uploaded files list mein file name par click karne se us upload ko Spam Watch mein analyse kar sakti hain.' },
  { match: /spam.*scan kaise|spam watch kaise|phishing.*scan kaise/, answer: 'Spam Watch kholiye, uploaded file selector se file chuniye, phir Scan selected file dabaiye. Results selected file ke stored logs ke liye hote hain.' },
  { match: /compact.*kya|compact interface.*use|theme.*kaise badle|light mode.*kaise|dark mode.*kaise/, answer: 'Settings → Appearance mein Light/Dark choose karke theme badlein. Compact interface on karne se cards aur rows ki spacing kam hoti hai. Reset preferences icon default display settings restore karta hai.' },
  { match: /mitre.*kya|brute.?force.*mitre|t1110/, answer: 'MITRE ATT&CK attacker tactics aur techniques ka framework hai. SIEM mein brute_force event T1110 – Brute Force technique se map hota hai, jo Credential Access tactic ke under hai.' },
  { match: /what (?:is|does) (?:this|the) (?:app|siem|platform)|what is siem ai|about this (?:app|project)/, answer: 'SIEM AI is a security monitoring workspace. Upload log files to store and evaluate records, review generated alerts, scan a selected upload for spam or phishing, and explore mapped MITRE ATT&CK techniques.' },
  { match: /how (?:do i|to) upload|upload instructions|supported (?:file|format)/, answer: 'Open Log Ingestion, choose a CSV, LOG, or TXT file, then select Upload and process. The SIEM stores the parsed records and evaluates them for alerts. Uploaded files and their alert counts appear in the Uploaded files section.' },
  { match: /how (?:are|do) alerts? (?:generated|create)|alert generation|where (?:do|are) alerts? come from/, answer: 'Alerts are generated when an uploaded log file is evaluated by the SIEM rule and ML engines. No new upload means no new alerts are generated. Each alert is linked to its source log.' },
  { match: /spam watch|scan.*spam|spam.*scan|phishing scan/, answer: 'In Spam Watch, choose an uploaded file and select Scan selected file. The scanner checks that file’s stored log text for spam and phishing indicators. Results are limited to the selected upload.' },
  { match: /delete.*(?:upload|file|logs?)|remove.*(?:upload|file)/, answer: 'Open Log Ingestion → Uploaded files and use Delete beside the file. This removes that upload’s stored logs and generated alerts.' },
  { match: /feedback.*(?:attach|file|screenshot)|attachment.*feedback/, answer: 'Feedback is under the Feedback section. A screenshot or video attachment is optional; you can submit feedback without uploading a file.' },
  { match: /google.*(?:sign|login)|github.*(?:sign|login)|oauth/, answer: 'Google and GitHub sign-in need OAuth Client ID and Client Secret values configured in backend/.env. The backend setup guide is backend/OAUTH_SETUP.md. Keep the client secret out of frontend code.' },
  { match: /phone.*(?:otp|sign|login)|(?:otp|sms).*(?:phone|mobile)|mobile login/, answer: 'Mobile-number verification and phone sign-in are not available in this app. Sign in with your username or email and password, or use Google/GitHub if configured.' },
  { match: /review.*alert|alert.*details|event details|alert queue.*use|alert status|status.*alert/, answer: 'In Alert Queue, use the row Actions button to open details. Severity, status, source, timestamp, and any MITRE mapping appear there. To change status, press Action and choose Open, Investigating, Confirmed threat, False positive, or Resolved.' },
  { match: /mitre|att&ck|brute.?force.*technique|technique.*id/, answer: 'The MITRE ATT&CK page maps detected activity to attacker tactics and techniques. Example: brute_force maps to T1110 Brute Force under Credential Access. Alert details show the mapping when one is available.' },
  { match: /compact interface|compact mode|compact ka kya|spacing kam/, answer: 'In Settings → Appearance, turn on Compact interface to reduce spacing in cards, panels, and rows, so more content fits on screen. The preference is saved in this browser.' },
  { match: /light mode|dark mode|theme change|theme kaise|color theme/, answer: 'In Settings → Appearance, choose Light or Dark. The theme applies immediately and is saved in this browser.' },
  { match: /session expired|sign.?in.*expire|logout|sign out/, answer: 'A sign-in session expires when its saved login token is no longer valid. Sign in again to create a fresh session.' },
]

const pageGuides = {
  overview: 'Aap Overview par hain. Yahan logs/alerts ka summary, severity, charts aur recent records dikhte hain. Kisi alert ki details ke liye Alert Queue kholiye.',
  ingestion: 'Aap Log Ingestion par hain. CSV, LOG ya TXT file choose karke upload karein. Uploaded files mein filename par click karke us file ko analyse karein; Delete us file ke logs aur generated alerts remove karta hai.',
  alerts: 'Aap Alert Queue par hain. Search ya filters se alerts dhoondhein. Row ke Actions button se event details, MITRE mapping aur status actions dekhein.',
  spam: 'Aap Spam Watch par hain. Uploaded file select karke scan karein; us file mein mile spam/phishing alerts yahin review karein.',
  mitre: 'Aap MITRE ATT&CK par hain. Techniques tactic ke hisaab se grouped hain. Technique ID/name search karein; T1110 Brute Force, Credential Access ke andar hai.',
  settings: 'Aap Settings par hain. Appearance mein theme aur compact spacing badlein. Account session mein signed-in user dekhein. Reset icon display preferences ko default par laata hai.',
  feedback: 'Aap Feedback par hain. Category choose karke issue describe karein. Privacy consent zaroori hai; file attach karna optional hai.',
  graph: 'Aap Graph Investigation par hain. Selected upload se synced Event, Alert, IP, User, Device aur MITRE nodes aur unke connections explore karein. Kisi node ko select karke uski properties dekhein.',
  account: 'Aap Account Center par hain. Yahan apni profile aur account details dekhein ya update karein.',
  admin: 'Aap Admin par hain. User, feedback aur system administration sections yahan available hain.',
  investigation: 'Aap Alert Investigation par hain. Alert ke source log, severity, status, MITRE mapping aur recommended resolution ko review karein.',
}

const pageGuidesEn = {
  overview: 'You are on Overview. It summarizes logs, alerts, severity, charts, and recent records. Open Alert Queue to inspect an alert.',
  ingestion: 'You are on Log Ingestion. Choose a CSV, LOG, or TXT file and upload it. Click its filename in Uploaded files to analyse that upload; Delete removes its logs and generated alerts.',
  alerts: 'You are on Alert Queue. Search or filter alerts, then use a row Actions button to view event details, MITRE mapping, and status actions.',
  spam: 'You are on Spam Watch. Select an uploaded file and scan it to review spam or phishing alerts found in that file.',
  mitre: 'You are on MITRE ATT&CK. Techniques are grouped by tactic. Search by technique ID or name; T1110 Brute Force is under Credential Access.',
  settings: 'You are on Settings. Appearance controls the theme and compact spacing. Account session shows the signed-in user. The reset icon restores display defaults.',
  feedback: 'You are on Feedback. Choose a category and describe the issue. Privacy consent is required; file attachments are optional.',
  graph: 'You are on Graph Investigation. Explore Event, Alert, IP, User, Device, and MITRE nodes synced from the selected upload. Select a node to inspect its properties.',
  account: 'You are on Account Center. View or update your profile and account details here.',
  admin: 'You are on Admin. User, feedback, and system administration sections are available here.',
  investigation: 'You are on Alert Investigation. Review the source log, severity, status, MITRE mapping, and recommended resolution for the alert.',
}

const pageContents = {
  overview: 'Overview is the SIEM summary page. It includes KPI cards for Logs stored, Alerts, Critical alerts, and Log sources; an Event activity timeline; a Severity distribution chart; Alert categories; Latest records for the selected category; and a Knowledge Graph preview near the bottom.',
  ingestion: 'Log Ingestion lets you choose and upload CSV, LOG, or TXT files. The Uploaded files list shows each filename, its stored-log and generated-alert counts, and upload time. Selecting a filename opens its analysis in Spam Watch; deleting a filename removes its matching stored logs and alerts.',
  alerts: 'Alert Queue lists generated alerts in pages of up to 500. Search and severity/status filters help find alerts on the current page. Each row shows its ID, event type, source, severity, status, and timestamp; Actions opens alert details, and the status selector records workflow changes. You can also export the filtered results.',
  investigation: 'Alert Investigation focuses on one selected alert. It shows the alert summary and severity, explains what happened, displays the source event evidence, presents recommended resolution steps for that alert, and lets you mark it resolved.',
  graph: 'Graph Investigation shows an interactive graph for the selected upload. Search and filters narrow entities by text, node type, severity, and relationship. Selecting a node shows its properties and connected relationships.',
  spam: 'Spam Watch lets you select an uploaded file and review matching spam or phishing alerts. Search narrows the alert list, and unresolved matching alerts can be marked resolved.',
  mitre: 'Attack Framework displays MITRE ATT&CK techniques grouped by tactic. Search by technique name or ID, filter by tactic, read each technique description, or open its official MITRE page.',
  account: 'Account Center contains your profile details, connected Google/GitHub sign-in options, password and sign-in security controls, and a device section for reviewing active sessions and signing out devices.',
  settings: 'Settings contains Appearance controls for Light/Dark theme and compact spacing, account-session information with sign-out, and a reset control for display preferences.',
  feedback: 'Feedback is a form for rating your experience, choosing a category, describing why you visited and whether you found what you needed, and adding comments. Consent is required; image/video attachments are optional. Submissions are sent to SIEM administrators for review.',
  admin: 'Admin has tabs for user accounts, recent activity, and submitted feedback. Administrators can search accounts, manage roles, review activity, and search feedback submissions.',
}

const screenAliases = [
  ['investigation', ['alert investigation']],
  ['ingestion', ['log ingestion', 'ingestion']],
  ['alerts', ['alert queue']],
  ['graph', ['graph investigation', 'knowledge graph']],
  ['mitre', ['attack framework', 'mitre att&ck', 'mitre']],
  ['spam', ['spam watch']],
  ['account', ['account center']],
  ['settings', ['settings', 'setting', 'preferences', 'appearance settings']],
  ['feedback', ['feedback']],
  ['admin', ['admin']],
  ['overview', ['overview', 'dashboard']],
]

function pageContentAnswer(prompt, currentPage, activeFilename) {
  const asksAboutPage = /\bwhat(?:'s| is) (?:in|on|inside)\b|\bwhat is .+\b(page|screen)\b|\bwhat does .+\b(page|screen)\b|\b(tell me about|explain|describe)\b/i.test(prompt)
  if (!asksAboutPage) return null
  const currentScreenQuestion = /\b(this|current) (page|screen)\b/i.test(prompt)
  const target = screenAliases.find(([, aliases]) => aliases.some(alias => prompt.includes(alias)))
  const page = target?.[0] || (currentScreenQuestion ? currentPage : null)
  if (!page || !pageContents[page]) return null
  if (page === 'overview') {
    return `${pageContents.overview}${activeFilename ? ` Counts and charts are scoped to the selected upload, ${activeFilename}.` : ' Select an uploaded file to scope its counts and charts.'}`
  }
  return pageContents[page]
}

function buildReply(question, events, logsTotal, alertsTotal, currentPage, activeFilename) {
  const prompt = question.toLowerCase()
  const isHindi = false // Assistant responses are intentionally English-only.
  const alerts = events.filter(event => event.recordType === 'alert')
  const logs = events.filter(event => event.recordType === 'log')
  const critical = alerts.filter(event => event.severity === 'Critical')
  const high = alerts.filter(event => event.severity === 'High')
  const asksGraphLocation = /\bwhere\b.*\b(graph|knowledge graph)\b|\b(graph|knowledge graph)\b.*\b(where|located|find|location)\b/i.test(prompt)

  if (/^(hi+|h+i+|hello+|hey+|namaste|namaskar|good morning|good afternoon|good evening)[\s.!?,]*$/i.test(prompt)) {
    return isHindi
      ? 'Namaste! Main aapko SIEM AI use karne, selected file ke logs/alerts samajhne, ya kisi screen par guide karne mein madad kar sakta hoon. Aap kya dekhna chahti hain?'
      : 'Hi! I can help you understand your selected file’s logs and alerts, explain any SIEM AI screen, or guide you through a task. What would you like to do?'
  }
  if (/^(thanks?|thank you|thx|shukriya|dhanyavaad|thanku)[\s.!?,]*$/i.test(prompt)) {
    return isHindi ? 'Aapka swagat hai! SIEM AI ke kisi bhi section ya alert ke baare mein pooch sakti hain.' : 'You’re welcome! Ask me about any SIEM AI section, alert, or next step.'
  }
  if (/^(bye|goodbye|see you|alvida|fir milte hain)[\s.!?,]*$/i.test(prompt)) {
    return isHindi ? 'Phir milte hain! Jab zaroorat ho, yahin se pooch lena.' : 'Goodbye! I’ll be here whenever you need help.'
  }

  if (/selected file|current file|this file|this upload|dataset|is file mein|is file|selected upload|iss file/.test(prompt)) {
    if (!logsTotal && !alertsTotal) return isHindi ? 'Abhi selected file ka data load nahi hua. Overview mein file select karein ya Log Ingestion se upload karein.' : 'No selected-file data is loaded yet. Select a file in Overview or upload one from Log Ingestion.'
    return isHindi
      ? `${currentPage === 'overview' ? 'Selected file' : 'Current workspace'}: ${logsTotal.toLocaleString()} logs aur ${alertsTotal.toLocaleString()} alerts${activeFilename ? ` (${activeFilename})` : ''}.`
      : `${currentPage === 'overview' ? 'Selected file' : 'Current workspace'}: ${logsTotal.toLocaleString()} logs and ${alertsTotal.toLocaleString()} alerts${activeFilename ? ` (${activeFilename})` : ''}.`
  }
  if (asksGraphLocation) {
    if (currentPage === 'graph') return 'You are on Graph Investigation, which shows the interactive Knowledge Graph. The compact graph preview is near the bottom of the Overview page.'
    return 'On the Overview page, scroll down to the Knowledge Graph panel near the bottom. Select “View Full Graph” there, or open “Graph Investigation” from the left sidebar to explore it interactively.'
  }
  const pageDescription = pageContentAnswer(prompt, currentPage, activeFilename)
  if (pageDescription) return pageDescription
  if (/knowledge graph|graph investigation|graph nodes|nodes and relationships|graph.*relationship|relationship.*graph|neo4j/.test(prompt)) {
    return isHindi
      ? 'Knowledge Graph mein node ek entity/record hota hai—jaise Event, Alert, IP, User, Device ya MITRE technique. Relationship unke beech ka saved connection hota hai. Isliye nodes aur relationships ke counts uploaded logs/alerts ke counts se zyada ho sakte hain. Overview ke graph metrics selected file ke linked graph records ka total dikhate hain.'
      : 'In the Knowledge Graph, a node is an entity or record such as an Event, Alert, IP, User, Device, or MITRE technique. A relationship is a saved connection between nodes. Their counts can be higher than uploaded log or alert counts because one log can create several graph entities and links. Overview graph metrics count records linked to the selected file.'
  }
  if (/severity distribution|severity chart|severity levels|severity meaning/.test(prompt)) {
    return isHindi
      ? 'Severity distribution selected file ke alerts ko severity—Critical, High, Medium aur Low—ke hisaab se group karta hai. Ek alert sirf apni ek severity category mein count hona chahiye.'
      : 'Severity distribution groups alerts from the selected file by Critical, High, Medium, and Low. Each alert should be counted in only its own severity category.'
  }
  if (/event activity|timestamp|time graph|same time/.test(prompt)) {
    return isHindi
      ? 'Event Activity log ke original event timestamp ko use karta hai. Source timestamp missing ho toh ingestion time fallback ke roop mein dikhaya ja sakta hai; chart legend dono ko alag batata hai.'
      : 'Event Activity uses the original event timestamp when available. If the source timestamp is missing, ingestion time can be used as a fallback; the chart legend distinguishes them.'
  }
  if (/alert categor|latest records|latest record/.test(prompt)) {
    return isHindi
      ? 'Alert Categories selected file ke MITRE-mapped alerts ko technique ke hisaab se group karta hai. Latest Records mein chosen category ke recent matching alerts dikhte hain; category dropdown badalne par list bhi badalti hai.'
      : 'Alert Categories groups MITRE-mapped alerts from the selected file by technique. Latest Records shows recent alerts for the chosen category; changing the category selector updates that list.'
  }
  if (/(difference|farak|alag).*(logs?|alerts?)|(logs?).*(vs|versus|aur alerts?)/.test(prompt)) {
    return isHindi
      ? 'Log ek original event/record hota hai jo file se store hua. Alert ek detection hota hai jo rule ya analysis ko suspicious activity milne par banta hai. Har log ka alert banna zaroori nahi, aur ek alert apne source log se linked hota hai.'
      : 'A log is an original event stored from the uploaded file. An alert is a detection created when a rule or analysis finds suspicious activity. Not every log becomes an alert, and each alert links back to its source log.'
  }
  if (/recommended resolution|resolution.*same|same.*resolution/.test(prompt)) {
    return isHindi
      ? 'Recommended resolution alert ke type, severity aur available event details ke hisaab se honi chahiye. Use investigate karne ke liye guidance samjhein; action lene se pehle source log aur alert details verify karein.'
      : 'Recommended resolution should depend on the alert type, severity, and available event details. Treat it as investigation guidance and verify the source log and alert details before taking action.'
  }
  if (/feedback/.test(prompt)) {
    return isHindi
      ? 'Feedback bhejne ke liye Feedback screen kholiye, category chuniye, message likhiye aur consent checkbox select karke submit kijiye. Attachment optional hai. Admin screen ke Feedback Review section mein submitted feedback dekha ja sakta hai.'
      : 'To send feedback, open Feedback, choose a category, write your message, accept the consent checkbox, and submit. Attachments are optional. Submitted feedback can be reviewed in the Admin screen’s Feedback Review section.'
  }

  // Recognize the ingestion success text when a user pastes it into chat.
  // Handle it before alert-category intents so a pasted result is never
  // misread as a question about spam/phishing records.
  if (/logs? ingested|logs? stored|automatic investigation scheduled|rule\s*\+\s*ml engines?/i.test(prompt) && /alerts? created/i.test(prompt)) {
    const counts = prompt.match(/(\d+)\s+logs? stored[,;.]?\s*(\d+)\s+skipped[,;.]?\s*(\d+)\s+alerts? created/i)
    if (counts) return `Upload completed successfully: ${counts[1]} logs stored, ${counts[2]} skipped, and ${counts[3]} alerts created. The alerts were generated from this upload and can be reviewed in Alert Queue.`
    return 'This message confirms the upload completed: logs were stored and evaluated, and alerts were created for review in Alert Queue.'
  }

  if (/(what is this|what does this|this section|ye kya|ye kis liye|iska kya use|is section|ye kis kaam|kya use hai)/.test(prompt)) {
    return isHindi
      ? (pageGuides[currentPage] || 'SIEM AI mein Overview par summaries, Log Ingestion par file processing, Alert Queue par investigations, Spam Watch par spam scans, MITRE ATT&CK par technique mappings, Settings par preferences, aur Feedback par issue reporting milti hai.')
      : (pageGuidesEn[currentPage] || 'SIEM AI includes Overview for summaries, Log Ingestion for file processing, Alert Queue for investigations, Spam Watch for file scans, MITRE ATT&CK for technique mappings, Settings for preferences, and Feedback for issue reports.')
  }
  if (/\b(help|what can you do|commands|guide me|guide|samjhao|samjha do|kaise use|kaha se shuru|start kaise)\b/.test(prompt)) {
    return isHindi
      ? `Main SIEM AI use karne mein step-by-step guide karunga. ${pageGuides[currentPage] || 'Sidebar se Overview, Log Ingestion, Alert Queue, Spam Watch, MITRE ATT&CK, Settings ya Feedback khol sakti hain.'}\n\nAap pooch sakti hain: “ye section kya karta hai?”, “alert ka status kaise badlu?” ya “is error ka kya matlab hai?” Main loaded alerts/logs ka summary bhi de sakta hoon.`
      : `I can guide you through SIEM AI step by step. ${pageGuidesEn[currentPage] || 'Use the sidebar to open Overview, Log Ingestion, Alert Queue, Spam Watch, MITRE ATT&CK, Settings, or Feedback.'}\n\nAsk what a section does, how to change an alert status, or what an error means. I can also summarize the loaded alerts and logs.`
  }
  if (/critical|high severity|highest risk/.test(prompt)) {
    const matches = /critical/.test(prompt) ? critical : high
    if (!matches.length) return `There are no ${/critical/.test(prompt) ? 'critical' : 'high severity'} alerts in the currently loaded records.`
    return `${matches.length} ${/critical/.test(prompt) ? 'critical' : 'high severity'} alert${matches.length === 1 ? '' : 's'} in the loaded records:\n${matches.slice(0, 4).map(event => `• ${event.type} — ${event.source} (${event.id})`).join('\n')}${matches.length > 4 ? '\n…and more in Alert Queue.' : ''}`
  }
  const projectAnswer = projectAnswers.find(item => item.match.test(prompt))
  if (projectAnswer) return isHindi ? (projectAnswer.answerHi || projectAnswer.answer) : (projectAnswer.answerEn || projectAnswer.answer)
  if (/spam|phish|junk mail/.test(prompt)) {
    const matches = alerts.filter(event => /spam|phish|mail|email|bulk/i.test(`${event.type} ${event.message}`))
    if (matches.length) return `${matches.length} spam or phishing alert${matches.length === 1 ? '' : 's'} in the currently loaded records:\n${matches.slice(0, 5).map(event => `• ${event.type} — ${event.source} (${event.id})`).join('\n')}${matches.length > 5 ? '\n…and more in Spam Watch.' : ''}`
    return `There are no spam or phishing alerts in the currently loaded records. Spam Watch scans one selected uploaded file; ${logsTotal ? 'choose a file there and run “Scan selected file” to check its stored logs.' : 'upload a log file first, then select it in Spam Watch and run a scan.'}`
  }
  if (/mitre|att&ck|attack framework/.test(prompt)) {
    const mapped = [...new Map(alerts.map(event => {
      const raw = event.raw || {}
      const id = raw.mitre_technique_id
      return id ? [id, `${id} ${raw.mitre_technique_name || ''} — ${raw.mitre_tactic || ''}`] : null
    }).filter(Boolean))]
    return mapped.length ? `MITRE ATT&CK mappings in the loaded alerts:\n${mapped.slice(0, 5).map(([, description]) => `• ${description}`).join('\n')}` : 'The MITRE ATT&CK section lists the five unique techniques configured for this SIEM. An alert appears mapped when its detection rule has an associated technique.'
  }
  if (/\b(open|unresolved|pending|resolved|investigat(?:ing|ion))\b/.test(prompt) && /alert|status|case/.test(prompt)) {
    const status = /resolved/.test(prompt) ? 'Resolved' : /investigat/.test(prompt) ? 'Investigating' : 'Open'
    const matches = alerts.filter(event => event.status === status)
    return `${matches.length} ${status.toLowerCase()} alert${matches.length === 1 ? '' : 's'} in the currently loaded records.${matches.length ? `\n${matches.slice(0, 5).map(event => `• ${event.type} — ${event.source} (${event.id})`).join('\n')}` : ''}`
  }
  if (/alert|threat|summary|summari[sz]e/.test(prompt)) {
    if (!alertsTotal) return 'No alerts are loaded for this session yet. Upload a log file in Log Ingestion to run detection and create alerts.'
    const scope = activeFilename ? ` in ${activeFilename}` : ' in the loaded workspace'
    return `The SIEM has ${alertsTotal.toLocaleString()} alerts${scope}. I can see ${alerts.length} loaded here, including ${critical.length} critical and ${high.length} high severity. There are ${logsTotal.toLocaleString()} logs in this scope.`
  }
  if (/log|upload|file|ingest/.test(prompt)) {
    if (!logsTotal) return 'There are no uploaded logs in this workspace yet. Open Log Ingestion and upload a CSV, LOG, or TXT file to begin.'
    const sources = [...new Set(logs.map(event => event.raw?.source_file).filter(Boolean))]
    return `${logsTotal.toLocaleString()} logs are stored${activeFilename ? ` in ${activeFilename}` : ' in this workspace'}. ${sources.length ? `Loaded file${sources.length === 1 ? '' : 's'}: ${sources.slice(0, 4).join(', ')}.` : `${logs.length} log records are currently loaded.`} Upload another file from Log Ingestion to analyze it.`
  }
  if (/recent|latest|activity/.test(prompt)) {
    const recent = [...events].sort((a, b) => timestampValue(b.time) - timestampValue(a.time)).slice(0, 4)
    if (!recent.length) return 'No activity is loaded yet. Upload a log file to get started.'
    return `Recent loaded activity:\n${recent.map(event => `• ${event.recordType === 'alert' ? 'Alert' : 'Log'}: ${event.type} — ${event.source} (${event.severity})`).join('\n')}`
  }

  const matches = events.filter(event => `${event.id} ${event.type} ${event.source} ${event.message}`.toLowerCase().includes(prompt))
  if (matches.length) {
    return `I found ${matches.length} matching loaded record${matches.length === 1 ? '' : 's'}:\n${matches.slice(0, 4).map(event => `• ${event.recordType === 'alert' ? 'Alert' : 'Log'}: ${event.type} — ${event.source} (${event.id})`).join('\n')}`
  }
  return 'I couldn’t find that in the loaded records. Try asking for an alert summary, critical alerts, recent activity, or search by IP or event type.'
}

export default function ChatAssistant({ events, logsTotal, alertsTotal, apiConnected, currentPage, activeFilename = '', isAdmin = false, onNavigate }) {
  const [open, setOpen] = useState(false)
  const [avoidDelete, setAvoidDelete] = useState(false)
  const [draft, setDraft] = useState('')
  const [suggestions, setSuggestions] = useState(() => pageQuestions[currentPage] || quickQuestions)
  const [messages, setMessages] = useState([
    { id: 1, role: 'assistant', text: 'Hi! I’m SIEM AI Assistant. Ask me about the logs and alerts in your workspace.' },
  ])
  const listRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    setSuggestions(pageQuestions[currentPage] || quickQuestions)
  }, [currentPage])

  useEffect(() => {
    if (open) {
      listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
      inputRef.current?.focus()
    }
  }, [open, messages])

  useEffect(() => {
    const handlePointerMove = event => {
      const nearDeleteButton = [...document.querySelectorAll('.upload-history-delete:not(:disabled)')].some(button => {
        const rect = button.getBoundingClientRect()
        const distanceX = Math.max(rect.left - event.clientX, 0, event.clientX - rect.right)
        const distanceY = Math.max(rect.top - event.clientY, 0, event.clientY - rect.bottom)
        return distanceX <= 48 && distanceY <= 48
      })
      setAvoidDelete(current => current === nearDeleteButton ? current : nearDeleteButton)
    }
    const resetAvoidance = () => setAvoidDelete(false)
    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    window.addEventListener('blur', resetAvoidance)
    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('blur', resetAvoidance)
    }
  }, [])

  const ask = question => {
    const text = question.trim()
    if (!text) return
    const explicitDestination = pageForNavigationRequest(text)
    const asksGraphLocation = /\bwhere\b.*\b(graph|knowledge graph)\b|\b(graph|knowledge graph)\b.*\b(where|located|find|location)\b/i.test(text)
    const destination = explicitDestination || (asksGraphLocation
      ? currentPage === 'graph' ? ['overview', 'Overview'] : ['graph', 'Graph Investigation']
      : null)
    const adminDenied = destination?.[0] === 'admin' && !isAdmin
    const response = adminDenied
      ? 'The Admin screen is available to administrator accounts only.'
      : explicitDestination
        ? `I can take you to ${destination[1]}. Use the button below to open it.`
      : buildReply(text, events, logsTotal, alertsTotal, currentPage, activeFilename)
    setMessages(current => [
      ...current,
      { id: Date.now(), role: 'user', text },
      { id: Date.now() + 1, role: 'assistant', text: response, action: destination && !adminDenied ? { page: destination[0], label: destination[1] } : null },
    ])
    setSuggestions(followUpQuestions(text, currentPage))
    setDraft('')
  }

  const resetChat = () => {
    setMessages([{ id: Date.now(), role: 'assistant', text: 'Chat cleared. Ask me about the logs and alerts in your workspace.' }])
    setSuggestions(pageQuestions[currentPage] || quickQuestions)
  }

  return <div className={`chat-assistant${avoidDelete ? ' is-avoiding-delete' : ''}`}>
    {open && <button type="button" className="chat-backdrop" onClick={() => setOpen(false)} aria-label="Close SIEM AI Assistant sidebar"/>}
    {open && <section className="chat-panel" aria-label="SIEM AI Assistant sidebar">
      <header className="chat-header">
        <span className="chat-brand-icon"><img src="/chatbot-robot.svg" alt=""/></span>
        <div className="chat-heading"><strong>SIEM AI Assistant</strong><small><i className={`chat-status-dot${apiConnected ? ' is-online' : ''}`}/>{apiConnected ? 'Workspace connected' : 'Workspace data unavailable'}</small></div>
        <button type="button" className="chat-header-button" onClick={resetChat} aria-label="Clear chat"><RotateCcw size={15}/></button>
        <button type="button" className="chat-header-button" onClick={() => setOpen(false)} aria-label="Close chat"><X size={17}/></button>
      </header>
      <div className="chat-context"><Sparkles size={13}/>{activeFilename ? `Using ${activeFilename} · app guide + selected-file data` : 'App guide + loaded workspace data'}</div>
      <div className="chat-messages" ref={listRef} aria-live="polite">
        {messages.map(message => <div className={`chat-message ${message.role}`} key={message.id}>
          {message.role === 'assistant' && <span className="chat-message-avatar"><img src="/chatbot-robot.svg" alt=""/></span>}
          <div className="chat-message-content"><p>{message.text}</p>{message.action && <button type="button" className="chat-action" onClick={() => { onNavigate?.(message.action.page); setOpen(false) }}>Open {message.action.label}</button>}</div>
        </div>)}
      </div>
      <div className="chat-suggestions">{suggestions.map(question => <button type="button" key={question} onClick={() => ask(question)}>{question}</button>)}</div>
      <form className="chat-compose" onSubmit={event => { event.preventDefault(); ask(draft) }}>
        <input ref={inputRef} value={draft} onChange={event => setDraft(event.target.value)} placeholder="Ask how to use SIEM AI…" aria-label="Ask SIEM AI Assistant"/>
        <button type="submit" disabled={!draft.trim()} aria-label="Send message"><Send size={16}/></button>
      </form>
      <div className="chat-disclaimer">App guide · answers use built-in help and currently loaded workspace records</div>
    </section>}
    <button type="button" className={`chat-launcher${open ? ' is-open' : ''}`} onClick={() => setOpen(value => !value)} aria-expanded={open} aria-label={open ? 'Close SIEM AI Assistant' : 'Open SIEM AI Assistant'}>
      {open ? <X size={21}/> : <img src="/chatbot-robot.svg" alt="" className="chat-launcher-robot"/>}
    </button>
  </div>
}
