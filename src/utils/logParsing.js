// ---------------------------------------------------------------------
// Message-type detection + payload extraction for log rows — decides
// which extra copy actions (JSON with real quotes / cURL) to surface
// per row, regardless of which log group it came from.
// ---------------------------------------------------------------------

function safePythonDictParse(text) {
  if (!text) return null;
  try {
    const jsonish = text
      .replace(/'/g, '"')
      .replace(/\bNone\b/g, 'null')
      .replace(/\bTrue\b/g, 'true')
      .replace(/\bFalse\b/g, 'false');
    return JSON.parse(jsonish);
  } catch {
    return null;
  }
}

function extractBalancedObject(text, label) {
  if (!text || typeof text !== 'string') return null;
  const labelIndex = text.search(new RegExp(`${label}\\s*\\{`, 'i'));
  if (labelIndex < 0) return null;
  const start = text.indexOf('{', labelIndex);
  if (start < 0) return null;

  let depth = 0;
  let inSingleQuote = false;
  let inDoubleQuote = false;
  let escaped = false;

  for (let i = start; i < text.length; i += 1) {
    const char = text[i];

    if (escaped) {
      escaped = false;
      continue;
    }

    if (char === '\\' && (inSingleQuote || inDoubleQuote)) {
      escaped = true;
      continue;
    }

    if (char === '"' && !inSingleQuote) {
      inDoubleQuote = !inDoubleQuote;
      continue;
    }

    if (char === "'" && !inDoubleQuote) {
      inSingleQuote = !inSingleQuote;
      continue;
    }

    if (inSingleQuote || inDoubleQuote) continue;

    if (char === '{') {
      depth += 1;
    } else if (char === '}') {
      depth -= 1;
      if (depth === 0) {
        return text.slice(start, i + 1);
      }
    }
  }

  return null;
}

function normalizeEscapedJsonString(value) {
  if (!value || typeof value !== 'string') return value;

  return value
    .replace(/\\'/g, "'")
    .replace(/\\"/g, '"');
}

function decodePythonStringLiteral(rawValue) {
  if (!rawValue || typeof rawValue !== 'string') return rawValue;

  const trimmed = rawValue.trim();
  if (!trimmed) return trimmed;

  const first = trimmed[0];
  const last = trimmed[trimmed.length - 1];
  if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
    const inner = trimmed.slice(1, -1);
    return normalizeEscapedJsonString(inner);
  }

  return normalizeEscapedJsonString(trimmed);
}

function extractValueFromPythonDict(text, key) {
  if (!text || typeof text !== 'string') return null;

  const fieldRegex = new RegExp(`['\"]${key}['\"]\\s*:\\s*`, 'i');
  const fieldMatch = text.match(fieldRegex);
  if (!fieldMatch) return null;

  const valueStart = fieldMatch.index + fieldMatch[0].length;
  if (valueStart >= text.length) return null;

  const firstValueChar = text[valueStart];
  const hasQuotedValue = firstValueChar === "'" || firstValueChar === '"';
  if (hasQuotedValue) {
    const quote = firstValueChar;
    const quotedValueStart = valueStart + 1;
    let endIndex = -1;
    let bracketDepth = 0;
    let escaped = false;
    let inDoubleQuote = false;
    let inSingleQuote = false;

    for (let i = quotedValueStart; i < text.length; i += 1) {
      const char = text[i];

      if (escaped) {
        escaped = false;
        continue;
      }

      if (char === '\\') {
        escaped = true;
        continue;
      }

      if (char === '"' && !inSingleQuote) {
        inDoubleQuote = !inDoubleQuote;
        continue;
      }

      if (char === "'" && !inDoubleQuote) {
        const tail = text.slice(i + 1).trimStart();
        const afterComma = tail.replace(/^,\s*/, '');
        const isBoundary = tail === '' ||
          afterComma === '' ||
          afterComma.startsWith('}') ||
          afterComma.startsWith(']') ||
          /^['\"]?[A-Za-z_][A-Za-z0-9_]*['\"]?\s*:/i.test(afterComma);

        if (isBoundary) {
          endIndex = i;
          break;
        }

        inSingleQuote = !inSingleQuote;
        continue;
      }

      if (char === '{' || char === '[' || char === '(') {
        bracketDepth += 1;
      } else if (char === '}' || char === ']' || char === ')') {
        bracketDepth = Math.max(0, bracketDepth - 1);
      }

      if (char === quote && !inDoubleQuote && !inSingleQuote && bracketDepth === 0) {
        const tail = text.slice(i + 1).trimStart();
        const afterComma = tail.replace(/^,\s*/, '');
        const isBoundary = tail === '' ||
          afterComma === '' ||
          afterComma.startsWith('}') ||
          afterComma.startsWith(']') ||
          /^['\"]?[A-Za-z_][A-Za-z0-9_]*['\"]?\s*:/i.test(afterComma);
        if (isBoundary) {
          endIndex = i;
          break;
        }
      }
    }

    if (endIndex === -1) {
      return null;
    }

    return text.slice(quotedValueStart, endIndex);
  }

  const startIndex = valueStart;
  let depth = 0;
  let inSingleQuote = false;
  let inDoubleQuote = false;
  let escaped = false;

  for (let i = startIndex; i < text.length; i += 1) {
    const char = text[i];

    if (escaped) {
      escaped = false;
      continue;
    }

    if (char === '\\' && (inSingleQuote || inDoubleQuote)) {
      escaped = true;
      continue;
    }

    if (char === '"' && !inSingleQuote) {
      inDoubleQuote = !inDoubleQuote;
      continue;
    }

    if (char === "'" && !inDoubleQuote) {
      inSingleQuote = !inSingleQuote;
      continue;
    }

    if (inSingleQuote || inDoubleQuote) continue;

    if (char === '{' || char === '[' || char === '(') {
      depth += 1;
    } else if (char === '}' || char === ']' || char === ')') {
      depth = Math.max(0, depth - 1);
      if (depth === 0) {
        return text.slice(startIndex, i + 1).trim();
      }
    }

    if (depth === 0 && /[,\s]/.test(char)) {
      return text.slice(startIndex, i).trim();
    }
  }

  return text.slice(startIndex).trim();
}

function normalizeCurlData(dataValue) {
  if (dataValue === null || dataValue === undefined) return null;

  const decodedValue = typeof dataValue === 'string' ? decodePythonStringLiteral(dataValue) : dataValue;

  if (typeof decodedValue === 'string') {
    const trimmed = decodedValue.trim();
    if (!trimmed) return null;

    const candidate = (trimmed.startsWith('{') || trimmed.startsWith('[')) ? trimmed : decodePythonStringLiteral(trimmed);
    const repairableCandidate = normalizeEscapedJsonString(candidate);

    if ((repairableCandidate.startsWith('{') && repairableCandidate.endsWith('}')) || (repairableCandidate.startsWith('[') && repairableCandidate.endsWith(']'))) {
      try {
        return JSON.stringify(JSON.parse(repairableCandidate));
      } catch {
        return repairableCandidate;
      }
    }

    return repairableCandidate;
  }

  return JSON.stringify(decodedValue);
}

function escapeCurlShellString(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\$/g, '\\$')
    .replace(/`/g, '\\`');
}

// Strips the "Data at source," / "updated_data," prefix (or a
// "content b'...'" wrapper) and returns a pretty-printed JSON string with
// real double quotes. Returns null if it can't be parsed cleanly.
export function extractDictJson(rawMessage) {
  if (!rawMessage) return null;
  try {
    let cleanStr = rawMessage;
    const wrappedMatch = cleanStr.match(/content b'(.*?)'(\s*:\s*status\s*\d+)?$/is);
    if (wrappedMatch) {
      cleanStr = wrappedMatch[1];
    } else {
      const jsonMatch = cleanStr.match(/(?:Data at source|updated_data),\s*(\{[\s\S]*\})/i);
      if (jsonMatch) {
        cleanStr = jsonMatch[1];
      }
    }
    const standardizedJson = cleanStr
      .replace(/'/g, '"')
      .replace(/\bNone\b/g, 'null')
      .replace(/\bTrue\b/g, 'true')
      .replace(/\bFalse\b/g, 'false');
    return JSON.stringify(JSON.parse(standardizedJson), null, 2);
  } catch {
    return null;
  }
}

export function detectMessageType(message) {
  const text = message || '';
  if (/Data at source/i.test(text)) return 'data_at_source';
  if (/updated_data/i.test(text)) return 'updated_data';
  if (/make request Kwargs/i.test(text)) return 'request_kwargs';
  if (/request args/i.test(text)) return 'request_args';
  return 'other';
}

// "make request Kwargs : -> <url>, Payload : -> {...} headers -> {...}, bearer -> None, query_params -> {...}"
export function buildCurlFromKwargs(rawMessage) {
  if (!rawMessage) return null;
  try {
    const urlMatch = rawMessage.match(/Kwargs\s*:\s*->\s*([^,\n\r]+)/i);
    if (!urlMatch) return null;
    const url = urlMatch[1].trim();

    const payloadMatch = rawMessage.match(/Payload\s*:\s*->\s*(\{[\s\S]*?\})(?:\s*headers|\s*$)/i);
    const headersMatch = rawMessage.match(/headers\s*->\s*(\{[\s\S]*?\})(?:\s*,?\s*bearer|\s*$)/i);
    const queryMatch = rawMessage.match(/query_params\s*->\s*(\{[\s\S]*?\})/i);

    const payload = payloadMatch ? safePythonDictParse(payloadMatch[1]) : null;
    const headers = headersMatch ? safePythonDictParse(headersMatch[1]) : null;
    const queryParams = queryMatch ? safePythonDictParse(queryMatch[1]) : null;

    let finalUrl = url;
    if (queryParams && Object.keys(queryParams).length > 0) {
      const qs = new URLSearchParams(queryParams).toString();
      finalUrl += (url.includes('?') ? '&' : '?') + qs;
    }

    const method = payload ? 'POST' : 'GET';
    let curl = `curl --location --request ${method} '${finalUrl}'`;
    if (headers) {
      Object.entries(headers).forEach(([key, value]) => {
        curl += ` \\\n  --header '${key}: ${value}'`;
      });
    }
    if (payload) {
      const payloadValue = normalizeCurlData(payload);
      const safePayload = escapeCurlShellString(payloadValue);
      curl += ` \\\n  --header 'Content-Type: application/json'`;
      curl += ` \\\n  --data-raw "${safePayload}"`;
    }
    return curl;
  } catch {
    return null;
  }
}

// "request args {'method': 'POST', 'url': '...', 'data': '{...}'} : headers {...}"
export function buildCurlFromRequestArgs(rawMessage) {
  if (!rawMessage) return null;
  try {
    const requestArgsString = extractBalancedObject(rawMessage, 'request args');
    if (!requestArgsString) return null;

    const method = extractValueFromPythonDict(requestArgsString, 'method') || 'GET';
    const url = extractValueFromPythonDict(requestArgsString, 'url');
    const rawData = extractValueFromPythonDict(requestArgsString, 'data');
    const headersString = extractBalancedObject(rawMessage, 'headers');
    const headers = headersString ? safePythonDictParse(headersString) : null;

    if (!url) return null;

    let curl = `curl --location --request ${String(method).toUpperCase()} '${url}'`;
    if (headers) {
      Object.entries(headers).forEach(([key, value]) => {
        curl += ` \\\n  --header '${key}: ${value}'`;
      });
    }

    const dataPayload = normalizeCurlData(rawData);
    if (dataPayload) {
      const safePayload = escapeCurlShellString(dataPayload);
      curl += ` \\\n  --data-raw "${safePayload}"`;
    }

    return curl;
  } catch {
    return null;
  }
}
