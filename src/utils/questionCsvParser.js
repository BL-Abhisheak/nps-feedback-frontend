import {
  OPTION_REQUIRED_TYPES,
  SUPPORTED_QUESTION_TYPES,
} from '../services/questionBankService.js'

const REQUIRED_HEADERS = ['code', 'question', 'type']

const CANONICAL_TYPE_BY_LOWER = new Map(
  SUPPORTED_QUESTION_TYPES.map((type) => [type.toLowerCase(), type]),
)

function normalizeText(value) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
}

function splitCsvRecords(rawContent) {
  const content = String(rawContent ?? '').replace(/^\uFEFF/, '')
  const lines = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')

  if (lines.length > 1 && lines[lines.length - 1] === '') {
    lines.pop()
  }

  return lines
}

function parseCsvLine(line) {
  const fields = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i]

    if (inQuotes) {
      if (char === '"') {
        if (line[i + 1] === '"') {
          current += '"'
          i += 1
        } else {
          inQuotes = false
        }
      } else {
        current += char
      }
    } else if (char === '"') {
      if (current.length > 0) {
        return { error: 'Malformed CSV row: unexpected quote inside field.' }
      }
      inQuotes = true
    } else if (char === ',') {
      fields.push(current.trim())
      current = ''
    } else {
      current += char
    }
  }

  if (inQuotes) {
    return { error: 'Malformed CSV row: unclosed quotation mark.' }
  }

  fields.push(current.trim())
  return { fields }
}

function parseOptionsValue(rawOptions) {
  const trimmed = String(rawOptions ?? '').trim()
  if (!trimmed) {
    return []
  }

  const delimiter = trimmed.includes('|')
    ? '|'
    : trimmed.includes(';')
      ? ';'
      : ','

  return trimmed
    .split(delimiter)
    .map((item) => item.trim())
    .filter(Boolean)
}

/**
 * Validates and parses a CSV string against question bank rules and existing questions.
 */
export function parseAndValidateQuestionCsv(csvText, existingQuestions = []) {
  const lines = splitCsvRecords(csvText)

  if (lines.length === 0 || (lines.length === 1 && lines[0].trim() === '')) {
    return {
      headerError: 'The uploaded CSV file is empty.',
      rows: [],
      validRows: [],
      invalidRows: [],
    }
  }

  const headerResult = parseCsvLine(lines[0])
  if (headerResult.error) {
    return {
      headerError: `Header row error: ${headerResult.error}`,
      rows: [],
      validRows: [],
      invalidRows: [],
    }
  }

  const normalizedHeaders = headerResult.fields.map((header) =>
    header.toLowerCase().replace(/\s+/g, ''),
  )
  const missingHeaders = REQUIRED_HEADERS.filter(
    (required) => !normalizedHeaders.includes(required),
  )

  if (missingHeaders.length > 0) {
    return {
      headerError: `Missing required CSV header(s): ${missingHeaders.join(', ')}. Expected headers: code, question, type, options, rows, minLabel, maxLabel, nps.`,
      rows: [],
      validRows: [],
      invalidRows: [],
    }
  }

  if (lines.length === 1) {
    return {
      headerError: 'CSV contains headers only and no question rows.',
      rows: [],
      validRows: [],
      invalidRows: [],
    }
  }

  const headerIndex = {
    code: normalizedHeaders.indexOf('code'),
    question: normalizedHeaders.indexOf('question'),
    type: normalizedHeaders.indexOf('type'),
    options: normalizedHeaders.indexOf('options'),
    rows: normalizedHeaders.indexOf('rows'),
    minLabel: normalizedHeaders.indexOf('minlabel'),
    maxLabel: normalizedHeaders.indexOf('maxlabel'),
    nps: normalizedHeaders.indexOf('nps'),
  }

  const existingCodes = new Set(
    existingQuestions.map((q) => String(q.code ?? '').trim().toUpperCase()),
  )
  const existingTexts = new Set(
    existingQuestions.map((q) => normalizeText(q.question)),
  )
  const seenCsvCodes = new Set()
  const seenCsvTexts = new Set()

  const rows = []

  for (let idx = 1; idx < lines.length; idx += 1) {
    const rowNumber = idx + 1
    const rawLine = lines[idx]

    if (rawLine.trim() === '') {
      rows.push({
        rowNumber,
        code: '',
        question: '',
        type: '',
        options: [],
        rowCount: 0,
        isValid: false,
        reason: 'Empty row.',
      })
      continue
    }

    const parsed = parseCsvLine(rawLine)
    if (parsed.error) {
      rows.push({
        rowNumber,
        code: '',
        question: rawLine,
        type: '',
        options: [],
        rowCount: 0,
        isValid: false,
        reason: parsed.error,
      })
      continue
    }

    const fields = parsed.fields
    if (fields.length !== normalizedHeaders.length) {
      rows.push({
        rowNumber,
        code: fields[headerIndex.code] ?? '',
        question: fields[headerIndex.question] ?? '',
        type: fields[headerIndex.type] ?? '',
        options: [],
        rowCount: 0,
        isValid: false,
        reason: `Malformed CSV row: expected ${normalizedHeaders.length} columns but found ${fields.length}.`,
      })
      continue
    }

    const code = (fields[headerIndex.code] ?? '').trim().toUpperCase()
    const questionText = (fields[headerIndex.question] ?? '').trim()
    const rawType = (fields[headerIndex.type] ?? '').trim()
    const rawOptions =
      headerIndex.options !== -1 ? fields[headerIndex.options] ?? '' : ''
    const readColumn = (key) =>
      headerIndex[key] !== -1 ? (fields[headerIndex[key]] ?? '').trim() : ''
    const gridRows = parseOptionsValue(readColumn('rows'))
    const minLabel = readColumn('minLabel')
    const maxLabel = readColumn('maxLabel')
    const nps = ['true', 'yes', '1'].includes(readColumn('nps').toLowerCase())

    const canonicalType = CANONICAL_TYPE_BY_LOWER.get(rawType.toLowerCase()) ?? ''
    const parsedOptions = parseOptionsValue(rawOptions)
    const normalizedQuestionKey = normalizeText(questionText)
    const errors = []

    if (!code) {
      errors.push('Question code is required.')
    } else if (!/^[A-Z][A-Z0-9_]{1,49}$/.test(code)) {
      errors.push(
        'Code must start with a letter and use only letters, numbers or _ (2-50 characters).',
      )
    }

    if (!questionText) {
      errors.push('Question text is required.')
    }

    if (!rawType) {
      errors.push('Question type is required.')
    } else if (!canonicalType) {
      errors.push(
        `Invalid question type "${rawType}". Supported: ${SUPPORTED_QUESTION_TYPES.join(', ')}.`,
      )
    }

    if (canonicalType && OPTION_REQUIRED_TYPES.has(canonicalType)) {
      if (parsedOptions.length === 0) {
        errors.push(`Options are required for ${canonicalType}.`)
      } else if (parsedOptions.length < 2) {
        errors.push(`${canonicalType} requires at least 2 options.`)
      }
    }

    if (canonicalType === 'Linear scale' && parsedOptions.length >= 2) {
      const values = parsedOptions.map(Number)
      const isRange = values.every(
        (value, i) =>
          Number.isInteger(value) &&
          value >= 0 &&
          value <= 10 &&
          (i === 0 || value === values[i - 1] + 1),
      )
      if (!isRange) {
        errors.push('Linear scale options must be consecutive numbers from 0 to 10.')
      }
      if (!nps && (!minLabel || !maxLabel)) {
        errors.push('Linear scale requires minLabel and maxLabel.')
      }
    }

    if (canonicalType === 'Multiple-choice grid' && gridRows.length === 0) {
      errors.push('Multiple-choice grid requires row names in the rows column.')
    }

    if (code) {
      if (existingCodes.has(code)) {
        errors.push(`Duplicate code "${code}" already exists in this bank.`)
      } else if (seenCsvCodes.has(code)) {
        errors.push(`Duplicate code "${code}" appears earlier in this CSV.`)
      }
    }

    if (normalizedQuestionKey) {
      if (existingTexts.has(normalizedQuestionKey)) {
        errors.push('Duplicate question text already exists in this bank.')
      } else if (seenCsvTexts.has(normalizedQuestionKey)) {
        errors.push('Duplicate question text appears earlier in this CSV.')
      }
    }

    const isValid = errors.length === 0

    if (isValid) {
      seenCsvCodes.add(code)
      seenCsvTexts.add(normalizedQuestionKey)
    }

    rows.push({
      rowNumber,
      code,
      question: questionText,
      type: canonicalType || rawType,
      options:
        canonicalType && OPTION_REQUIRED_TYPES.has(canonicalType)
          ? parsedOptions
          : [],
      gridRows: canonicalType === 'Multiple-choice grid' ? gridRows : [],
      minLabel,
      maxLabel,
      nps,
      isValid,
      reason: isValid ? 'Valid' : errors.join(' '),
    })
  }

  return {
    headerError: '',
    rows,
    validRows: rows.filter((row) => row.isValid),
    invalidRows: rows.filter((row) => !row.isValid),
  }
}

export const SAMPLE_QUESTIONS_CSV = [
  'code,question,type,options,rows,minLabel,maxLabel,nps',
  'Q_SUPPORT,"How responsive was your mentor this week?",Linear scale,1|2|3|4|5,,Poor,Excellent,',
  'Q_DIFFICULTY,"How challenging were this week\'s exercises?",Multiple choice,"Too easy|Just right|Too hard",,,,',
  'Q_TOOLS,"Which lab setup worked best?",Dropdown,"Local IDE|Cloud VM|Both",,,,',
  'Q_TOPICS,"Rate module readiness",Multiple-choice grid,Ready|Needs Review,"Java|SQL|Git",,,',
  'Q_NOTES,"Share any additional suggestions.",Paragraph,,,,,',
].join('\n')