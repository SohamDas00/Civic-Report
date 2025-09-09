import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import fetch from 'node-fetch'
import { v4 as uuidv4 } from 'uuid'

dotenv.config()

const app = express()
const port = process.env.PORT || 4000

app.use(cors())
app.use(express.json({ limit: '2mb' }))

// In-memory stores (MVP)
const issues = new Map() // id -> issue
const userStats = new Map() // userId -> { points, badges: Set<string>, reports, verifications }

const CATEGORY_LABELS = [
	'pothole',
	'streetlight_outage',
	'graffiti',
	'trash',
	'vandalism',
	'flooding',
	'noise',
	'parking',
	'other'
]

function ensureUser(userId) {
	if (!userStats.has(userId)) {
		userStats.set(userId, { points: 0, badges: new Set(), reports: 0, verifications: 0 })
	}
	return userStats.get(userId)
}

function awardPoints(userId, amount) {
	const stats = ensureUser(userId)
	stats.points += amount
	return stats.points
}

function maybeAwardBadges(userId) {
	const stats = ensureUser(userId)
	if (stats.reports >= 1) stats.badges.add('first_reporter')
	if (stats.reports >= 10) stats.badges.add('pro_reporter')
	if (stats.verifications >= 5) stats.badges.add('community_helper')
	if (stats.points >= 500) stats.badges.add('civic_champion')
}

function toMeters(lat1, lon1, lat2, lon2) {
	const R = 6371000
	const toRad = d => (d * Math.PI) / 180
	const dLat = toRad(lat2 - lat1)
	const dLon = toRad(lon2 - lon1)
	const a =
		Math.sin(dLat / 2) * Math.sin(dLat / 2) +
		Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
		Math.sin(dLon / 2) * Math.sin(dLon / 2)
	const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
	return R * c
}

function defaultSeverity(category, description = '') {
	const text = `${category || ''} ${description}`.toLowerCase()
	if (/(sinkhole|flood|collapsed|fire|electrical|injury|hazard)/.test(text)) return 'Critical'
	if (/(blocked|dangerous|broken|spill|leak)/.test(text)) return 'Medium'
	return 'Low'
}

function bucketKey(lat, lng, precision = 3) {
	const factor = Math.pow(10, precision)
	return `${Math.round(lat * factor) / factor}_${Math.round(lng * factor) / factor}`
}

const DUP_RADIUS_METERS = Number(process.env.DUP_RADIUS_METERS || 15)

function computeTitleSimilarity(a = '', b = '') {
	const tokenize = (s) => (s || '')
		.toLowerCase()
		.replace(/[^a-z0-9\s]/g, ' ')
		.split(/\s+/)
		.filter(w => w.length >= 4)
	const A = new Set(tokenize(a))
	const B = new Set(tokenize(b))
	if (A.size === 0 || B.size === 0) return 0
	let intersection = 0
	for (const w of A) if (B.has(w)) intersection++
	const union = new Set([...A, ...B]).size
	return intersection / union
}

function findDuplicate({ title, category, latitude, longitude, photoUrl }) {
	let match = null
	let reason = ''
	for (const issue of issues.values()) {
		const distance = toMeters(latitude, longitude, issue.latitude, issue.longitude)
		const isNear = distance <= DUP_RADIUS_METERS
		const samePhoto = photoUrl && issue.photoUrl && photoUrl === issue.photoUrl
		const sameCategory = !category || category === issue.category
		const titleSim = computeTitleSimilarity(title, issue.title)
		const nearAndSimilar = isNear && sameCategory && titleSim >= 0.6
		if (samePhoto || nearAndSimilar) {
			match = issue
			reason = samePhoto ? 'same_photo' : `near_and_similar:${Math.round(titleSim * 100)}`
			break
		}
	}
	return { match, reason }
}

// Report an issue (with duplicate detection and gamification)
app.post('/api/issues', (req, res) => {
	try {
		const { title, description, photoUrl, latitude, longitude, userId, severity, category } = req.body || {}
		if (!title || typeof latitude !== 'number' || typeof longitude !== 'number' || !userId) {
			return res.status(400).json({ error: 'title, latitude, longitude, userId are required' })
		}

		const { match: dup, reason: dupReason } = findDuplicate({ title, category, latitude, longitude, photoUrl })
		const now = new Date().toISOString()

		if (dup) {
			dup.reportsCount += 1
			dup.lastReportedAt = now
			dup.reporters.add(userId)
			awardPoints(userId, 5) // smaller reward for duplicate report
			const stats = ensureUser(userId)
			stats.reports += 1
			maybeAwardBadges(userId)
			return res.json({ mergedInto: dup.id, issue: toClientIssue(dup), duplicate: true, reason: dupReason })
		}

		const id = uuidv4()
		// Use user-selected severity if provided, otherwise compute from content
		const finalSeverity = severity && ['Critical', 'Medium', 'Low'].includes(severity) 
			? severity 
			: defaultSeverity(category, description)
		
		const issue = {
			id,
			title,
			description: description || '',
			photoUrl: photoUrl || '',
			latitude,
			longitude,
			severity: finalSeverity,
			category: category || 'other',
			status: 'open',
			reportsCount: 1,
			confirmations: 0,
			votes: 0,
			createdAt: now,
			lastReportedAt: now,
			reporters: new Set([userId]),
			verifiers: new Set(),
			voters: new Set()
		}
		issues.set(id, issue)

		awardPoints(userId, 10)
		const stats = ensureUser(userId)
		stats.reports += 1
		maybeAwardBadges(userId)

		return res.status(201).json({ issue: toClientIssue(issue), duplicate: false })
	} catch (e) {
		return res.status(500).json({ error: 'Failed to create issue' })
	}
})

// List issues
app.get('/api/issues', (req, res) => {
	const { status, category, severity, sortBy = 'votes' } = req.query
	const list = [...issues.values()].filter(i => {
		if (status && i.status !== status) return false
		if (category && i.category !== category) return false
		if (severity && i.severity !== severity) return false
		return true
	}).sort((a, b) => {
		if (sortBy === 'votes') {
			return (b.votes || 0) - (a.votes || 0)
		} else if (sortBy === 'recent') {
			return new Date(b.createdAt) - new Date(a.createdAt)
		} else if (sortBy === 'severity') {
			const severityOrder = { 'Critical': 3, 'Medium': 2, 'Low': 1 }
			return (severityOrder[b.severity] || 0) - (severityOrder[a.severity] || 0)
		}
		return 0
	}).map(toClientIssue)
	return res.json({ issues: list })
})

// Verify if issue still exists (community verification)
app.post('/api/issues/:id/verify', (req, res) => {
	const { id } = req.params
	const { userId, exists = true } = req.body || {}
	if (!userId) return res.status(400).json({ error: 'userId required' })
	const issue = issues.get(id)
	if (!issue) return res.status(404).json({ error: 'Issue not found' })
	if (issue.verifiers.has(userId)) {
		// User already verified this issue
		return res.status(400).json({ error: 'You have already verified this issue' })
	}

	issue.verifiers.add(userId)
	const stats = ensureUser(userId)
	stats.verifications += 1
	awardPoints(userId, 2)
	maybeAwardBadges(userId)

	if (exists) {
		issue.confirmations += 1
	} else {
		// downvote existence: if enough negatives, mark resolved
		issue.confirmations = Math.max(0, issue.confirmations - 1)
	}

	if (issue.confirmations >= 5 && issue.status === 'open') {
		issue.status = 'verified'
	}

	if (!exists && issue.confirmations === 0) {
		issue.status = 'resolved'
	}

	return res.json({ issue: toClientIssue(issue) })
})

// Vote on issue (community voting)
app.post('/api/issues/:id/vote', (req, res) => {
	const { id } = req.params
	const { userId, vote } = req.body || {}
	if (!userId) return res.status(400).json({ error: 'userId required' })
	if (typeof vote !== 'boolean') return res.status(400).json({ error: 'vote must be true or false' })
	
	const issue = issues.get(id)
	if (!issue) return res.status(404).json({ error: 'Issue not found' })
	
	if (issue.voters.has(userId)) {
		// User already voted on this issue
		return res.status(400).json({ error: 'You have already voted on this issue' })
	}
	
	issue.voters.add(userId)
	if (vote) {
		issue.votes += 1
	} else {
		issue.votes = Math.max(0, issue.votes - 1)
	}
	
	// Award points for voting
	awardPoints(userId, 1)
	const stats = ensureUser(userId)
	stats.verifications += 1
	maybeAwardBadges(userId)
	
	return res.json({ issue: toClientIssue(issue) })
})

// Resolve/close issue (admin-lite)
app.post('/api/issues/:id/resolve', (req, res) => {
	const { id } = req.params
	const issue = issues.get(id)
	if (!issue) return res.status(404).json({ error: 'Issue not found' })
	issue.status = 'resolved'
	return res.json({ issue: toClientIssue(issue) })
})

// Heatmap buckets
app.get('/api/heatmap', (req, res) => {
	const precision = Number(req.query.precision || 3)
	const buckets = new Map()
	for (const i of issues.values()) {
		if (i.status === 'resolved') continue
		const key = bucketKey(i.latitude, i.longitude, precision)
		const cur = buckets.get(key) || {
			key,
			latitude: i.latitude,
			longitude: i.longitude,
			severityCounts: { Critical: 0, Medium: 0, Low: 0 },
			totalCount: 0
		}
		cur.totalCount += 1
		if (i.severity === 'Critical' || i.severity === 'Medium' || i.severity === 'Low') {
			cur.severityCounts[i.severity] += 1
		}
		buckets.set(key, cur)
	}

	const severityOrder = ['Critical', 'Medium', 'Low']
	const result = [...buckets.values()].map(b => {
		let topSeverity = 'Low'
		let maxCount = 0
		for (const sev of severityOrder) {
			const count = b.severityCounts[sev] || 0
			if (count > maxCount) { 
				topSeverity = sev
				maxCount = count
			}
		}
		return { 
			...b, 
			topSeverity,
			count: b.totalCount, // Keep total count for display
			criticalCount: b.severityCounts.Critical || 0,
			mediumCount: b.severityCounts.Medium || 0,
			lowCount: b.severityCounts.Low || 0
		}
	})

	return res.json({ buckets: result })
})

// AI categorization via Hugging Face zero-shot with keyword fallback
app.post('/api/categorize', async (req, res) => {
	try {
		const { title, description } = req.body || {}
		const input = [title, description].filter(Boolean).join('. ').toLowerCase()
		if (!input) return res.status(400).json({ error: 'title or description required' })
		
		// Keyword-based categorization as fallback
		function categorizeByKeywords(text) {
			const keywords = {
				'pothole': ['pothole', 'hole', 'road hole', 'street hole', 'pavement hole', 'asphalt hole', 'road damage', 'street damage'],
				'streetlight_outage': ['light', 'streetlight', 'street light', 'lamp', 'lamp post', 'lighting', 'dark', 'outage', 'broken light', 'flickering'],
				'graffiti': ['graffiti', 'spray', 'tag', 'vandalism', 'paint', 'wall art', 'drawing', 'marking'],
				'trash': ['trash', 'garbage', 'waste', 'litter', 'rubbish', 'dump', 'dirty', 'cleanup', 'bin', 'container'],
				'vandalism': ['vandalism', 'broken', 'damaged', 'destroyed', 'smashed', 'cracked', 'defaced', 'vandalized'],
				'flooding': ['flood', 'flooding', 'water', 'overflow', 'drain', 'sewer', 'rain', 'storm', 'wet', 'puddle'],
				'noise': ['noise', 'loud', 'sound', 'music', 'construction', 'traffic', 'disturbance', 'annoying'],
				'parking': ['parking', 'car', 'vehicle', 'space', 'spot', 'illegal', 'blocking', 'ticket', 'towed']
			}
			
			let bestMatch = 'other'
			let maxMatches = 0
			
			for (const [category, words] of Object.entries(keywords)) {
				const matches = words.filter(word => text.includes(word)).length
				if (matches > maxMatches) {
					maxMatches = matches
					bestMatch = category
				}
			}
			
			return { category: bestMatch, confidence: maxMatches > 0 ? Math.min(0.9, maxMatches * 0.3) : 0.1 }
		}
		
		const token = process.env.HF_TOKEN
		if (!token) {
			// Use keyword-based categorization
			const result = categorizeByKeywords(input)
			return res.json({ category: result.category, labels: CATEGORY_LABELS, confidence: result.confidence })
		}
		
		// Try Hugging Face API first
		try {
			const response = await fetch('https://api-inference.huggingface.co/models/facebook/bart-large-mnli', {
				method: 'POST',
				headers: {
					'Authorization': `Bearer ${token}`,
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({ inputs: input, parameters: { candidate_labels: CATEGORY_LABELS, multi_label: false } })
			})
			if (response.ok) {
				const data = await response.json()
				const labels = data.labels || []
				const scores = data.scores || []
				const best = labels[0] || 'other'
				const confidence = scores[0] || 0
				return res.json({ category: best, labels: CATEGORY_LABELS, confidence })
			}
		} catch (e) {
			// Fall back to keyword-based categorization
		}
		
		// Fallback to keyword-based categorization
		const result = categorizeByKeywords(input)
		return res.json({ category: result.category, labels: CATEGORY_LABELS, confidence: result.confidence })
	} catch (e) {
		return res.status(500).json({ error: 'Failed to categorize' })
	}
})

// User stats
app.get('/api/users/:userId/stats', (req, res) => {
	const { userId } = req.params
	const stats = ensureUser(userId)
	return res.json({ userId, points: stats.points, reports: stats.reports, verifications: stats.verifications, badges: [...stats.badges] })
})

function toClientIssue(issue) {
	return {
		id: issue.id,
		title: issue.title,
		description: issue.description,
		photoUrl: issue.photoUrl,
		latitude: issue.latitude,
		longitude: issue.longitude,
		severity: issue.severity,
		category: issue.category,
		status: issue.status,
		reportsCount: issue.reportsCount,
		confirmations: issue.confirmations,
		votes: issue.votes || 0,
		createdAt: issue.createdAt,
		lastReportedAt: issue.lastReportedAt,
		reporters: [...issue.reporters],
		verifiers: [...issue.verifiers],
		voters: [...(issue.voters || [])]
	}
}

app.get('/', (_req, res) => {
	res.send('Civic Issue Reporting Server is running')
})

app.listen(port, () => {
	console.log(`Server listening on http://localhost:${port}`)
})


