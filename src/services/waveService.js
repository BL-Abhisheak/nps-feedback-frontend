const STORAGE_KEY = 'nps_studio_waves_v1'

function readAllWaves() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeAllWaves(waves) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(waves))
  } catch {
    // Ignore storage quota or restricted context errors.
  }
}

/**
 * Lists waves for a given survey form ordered by wave number ascending.
 */
export function listFormWaves(formId) {
  const numericId = Number(formId)
  return readAllWaves()
    .filter((wave) => Number(wave.formId) === numericId)
    .sort((a, b) => Number(a.no) - Number(b.no))
}

/**
 * Fetches a single wave by its ID.
 */
export function getWaveById(waveId) {
  return readAllWaves().find((wave) => String(wave.id) === String(waveId)) ?? null
}

/**
 * Creates a new wave (DRAFT, SCHEDULED, or ACTIVE) for a survey form and returns it.
 */
export function createFormWave({
  formId,
  formVersion,
  startDate,
  endDate,
  labs = [],
  releaseNow = true,
  scheduleForFuture = false,
  roster = [],
  actorName = 'Admin',
}) {
  const all = readAllWaves()
  const existing = all.filter((w) => Number(w.formId) === Number(formId))
  const no = existing.length + 1
  const nowIso = new Date().toISOString()
  const status = releaseNow ? 'ACTIVE' : scheduleForFuture ? 'SCHEDULED' : 'DRAFT'

  const totalLearners =
    roster.length > 0
      ? roster.length
      : labs.reduce((sum, lab) => sum + Number(lab.learnerCount ?? 0), 0)

  const notices = releaseNow
    ? [
        {
          id: `n-${Date.now()}-1`,
          at: nowIso,
          who: 'Learners',
          event: `Wave ${no} released · email with personal link sent to ${totalLearners} learners in ${labs.length} ${labs.length === 1 ? 'lab' : 'labs'}`,
        },
        {
          id: `n-${Date.now()}-2`,
          at: nowIso,
          who: 'Mentors',
          event: `Release notice sent for ${labs.length} ${labs.length === 1 ? 'lab' : 'labs'}`,
        },
        {
          id: `n-${Date.now()}-3`,
          at: nowIso,
          who: 'CoE Head',
          event: 'Release notice sent',
        },
      ]
    : scheduleForFuture
      ? [
          {
            id: `n-${Date.now()}`,
            at: nowIso,
            who: actorName,
            event: `Scheduled Wave ${no} to launch on ${startDate} (valid until ${endDate}).`,
          },
        ]
      : [
          {
            id: `n-${Date.now()}`,
            at: nowIso,
            who: actorName,
            event: `Saved Wave ${no} as draft.`,
          },
        ]

  const waveId = `w-${formId}-${no}-${Date.now()}`
  const normalizedRoster = roster.map((student, index) => ({
    studentId: student.studentId,
    name: student.name,
    email: student.email,
    labCode: student.labCode || labs[0]?.code || 'Assigned',
    token:
      student.token ||
      `tk-${formId}-${no}-${index + 1}-${Math.random().toString(36).slice(2, 8)}`,
    status: 'PENDING',
    respondedAt: null,
  }))

  const wave = {
    id: waveId,
    formId: Number(formId),
    no,
    formVersion: Number(formVersion ?? 1),
    startDate,
    endDate,
    status,
    labs: labs.map((lab) => ({
      id: Number(lab.id ?? lab.labId),
      code: lab.code ?? lab.labCode ?? `Lab ${lab.id ?? lab.labId}`,
      learnerCount: Number(lab.learnerCount ?? 0),
      mentorName: lab.mentorName ?? '–',
      respondedCount: 0,
      nps: null,
    })),
    roster: normalizedRoster,
    responsesCount: 0,
    bouncedCount: 0,
    notices,
    createdAt: nowIso,
  }

  writeAllWaves([...all, wave])
  return wave
}

/**
 * Updates a wave's status and appends a communication log entry.
 */
export function updateWaveStatus(waveId, nextStatus, eventText, actorName = 'Admin') {
  const all = readAllWaves()
  const nowIso = new Date().toISOString()
  let updatedWave = null

  const nextAll = all.map((wave) => {
    if (String(wave.id) !== String(waveId)) return wave
    const nextNotices = eventText
      ? [
          {
            id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            at: nowIso,
            who: actorName,
            event: eventText,
          },
          ...(wave.notices ?? []),
        ]
      : wave.notices ?? []

    updatedWave = {
      ...wave,
      status: nextStatus,
      notices: nextNotices,
    }
    return updatedWave
  })

  writeAllWaves(nextAll)
  return updatedWave
}

/**
 * Extends a wave's expiry date and reopens it if it was previously CLOSED.
 */
export function extendWaveValidity(waveId, nextEndDate, actorName = 'Admin') {
  const all = readAllWaves()
  const nowIso = new Date().toISOString()
  let updatedWave = null

  const nextAll = all.map((wave) => {
    if (String(wave.id) !== String(waveId)) return wave
    const nextStatus = wave.status === 'CLOSED' ? 'ACTIVE' : wave.status
    const nextNotices = [
      {
        id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        at: nowIso,
        who: actorName,
        event: `Extended validity window to ${nextEndDate}.`,
      },
      ...(wave.notices ?? []),
    ]
    updatedWave = {
      ...wave,
      endDate: nextEndDate,
      status: nextStatus,
      notices: nextNotices,
    }
    return updatedWave
  })

  writeAllWaves(nextAll)
  return updatedWave
}

/**
 * Appends a communication log notice (e.g. reminder sent) to a wave.
 */
export function addWaveNotice(waveId, eventText, actorName = 'Admin') {
  const all = readAllWaves()
  const nowIso = new Date().toISOString()
  let updatedWave = null

  const nextAll = all.map((wave) => {
    if (String(wave.id) !== String(waveId)) return wave
    updatedWave = {
      ...wave,
      notices: [
        {
          id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          at: nowIso,
          who: actorName,
          event: eventText,
        },
        ...(wave.notices ?? []),
      ],
    }
    return updatedWave
  })

  writeAllWaves(nextAll)
  return updatedWave
}

/**
 * Records a fresh analysis run timestamp on a wave.
 */
export function runWaveAnalysis(waveId) {
  const all = readAllWaves()
  const nowIso = new Date().toISOString()
  let updatedWave = null

  const nextAll = all.map((wave) => {
    if (String(wave.id) !== String(waveId)) return wave
    updatedWave = {
      ...wave,
      analysisAt: nowIso,
    }
    return updatedWave
  })

  writeAllWaves(nextAll)
  return updatedWave
}

/**
 * Marks a closed wave's report as PUBLISHED.
 */
export function publishWaveReport(waveId, actorName = 'Admin') {
  const all = readAllWaves()
  const nowIso = new Date().toISOString()
  let updatedWave = null

  const nextAll = all.map((wave) => {
    if (String(wave.id) !== String(waveId)) return wave
    updatedWave = {
      ...wave,
      reportStatus: 'PUBLISHED',
      publishedAt: nowIso,
      notices: [
        {
          id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          at: nowIso,
          who: actorName,
          event: `Report published for Wave ${wave.waveNumber || ''}`.trim(),
        },
        ...(wave.notices ?? []),
      ],
    }
    return updatedWave
  })

  writeAllWaves(nextAll)
  return updatedWave
}

function calcNpsFromScores(scores) {
  if (!Array.isArray(scores) || scores.length === 0) return null
  const promoters = scores.filter((s) => s >= 9).length
  const detractors = scores.filter((s) => s <= 6).length
  return Math.round(((promoters - detractors) / scores.length) * 100)
}

/**
 * Records a learner response for a wave and recalculates lab & wave NPS.
 */
export function submitWaveResponse(waveId, { labId, learnerName = 'Learner', npsScore = null, answers = {} }) {
  const all = readAllWaves()
  const nowIso = new Date().toISOString()
  let updatedWave = null

  const nextAll = all.map((wave) => {
    if (String(wave.id) !== String(waveId)) return wave
    const entry = {
      id: `resp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      labId: Number(labId),
      learnerName,
      npsScore: npsScore !== null && npsScore !== undefined ? Number(npsScore) : null,
      answers,
      submittedAt: nowIso,
    }
    const nextResponses = [...(wave.responses ?? []), entry]
    const allScores = nextResponses
      .map((r) => r.npsScore)
      .filter((s) => typeof s === 'number' && !Number.isNaN(s))

    const nextLabs = (wave.labs ?? []).map((lab) => {
      if (Number(lab.id) !== Number(labId)) return lab
      const labResponses = nextResponses.filter((r) => Number(r.labId) === Number(labId))
      const labScores = labResponses
        .map((r) => r.npsScore)
        .filter((s) => typeof s === 'number' && !Number.isNaN(s))
      return {
        ...lab,
        respondedCount: labResponses.length,
        nps: calcNpsFromScores(labScores),
      }
    })

    updatedWave = {
      ...wave,
      responses: nextResponses,
      responsesCount: nextResponses.length,
      nps: calcNpsFromScores(allScores),
      labs: nextLabs,
    }
    return updatedWave
  })

  writeAllWaves(nextAll)
  return updatedWave
}
