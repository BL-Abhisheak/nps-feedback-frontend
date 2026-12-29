// import { apiRequest } from "./apiClient";

// function toSemesterId(label) {
//   const number = Number(String(label).match(/\d+/)?.[0]);
//   if (!Number.isInteger(number) || number < 1 || number > 8) {
//     throw new Error("Please select a valid semester.");
//   }
//   return number;
// }

// function toUiBank(bank) {
//   return {
//     id: bank.bankId,
//     name: bank.name,
//     coeId: bank.coeId,
//     semester: bank.semesterId ? `Sem ${bank.semesterId}` : "",
//     questionCount: bank.questionCount ?? 0,
//     archivedCount: 0,
//     surveyCount: bank.usedInSurveys ?? 0,
//   };
// }

// export async function fetchBanks() {
//   const data = await apiRequest("/api/banks");
//   return data.map(toUiBank);
// }

// export async function postBank({ name, semester, coeId = null }) {
//   const data = await apiRequest("/api/banks", {
//     method: "POST",
//     body: { name: name.trim(), coeId, semesterId: toSemesterId(semester) },
//   });
//   return toUiBank(data);
// }

// export async function patchBank(bankId, { name, semester }) {
//   const data = await apiRequest(`/api/banks/${bankId}`, {
//     method: "PATCH",
//     body: { name: name.trim(), semesterId: toSemesterId(semester) },
//   });
//   return toUiBank(data);
// }

import { apiRequest } from "./apiClient";

function toSemesterId(label) {
  const number = Number(String(label).match(/\d+/)?.[0]);
  if (!Number.isInteger(number) || number < 1 || number > 8) {
    throw new Error("Please select a valid semester.");
  }
  return number;
}

function toUiBank(bank) {
  return {
    id: bank.bankId,
    name: bank.name,
    coeId: bank.coeId,
    semesterId: bank.semesterId ?? null,
    semester: bank.semesterId ? `Sem ${bank.semesterId}` : "",
    questionCount: bank.questionCount ?? 0,
    archivedCount: 0,
    surveyCount: bank.usedInSurveys ?? 0,
  };
}

export async function fetchBanks() {
  const data = await apiRequest("/api/banks");
  return data.map(toUiBank);
}

export async function postBank({ name, semester, coeId = null }) {
  const data = await apiRequest("/api/banks", {
    method: "POST",
    body: { name: name.trim(), coeId, semesterId: toSemesterId(semester) },
  });
  return toUiBank(data);
}

export async function patchBank(bankId, { name, semester }) {
  const data = await apiRequest(`/api/banks/${bankId}`, {
    method: "PATCH",
    body: { name: name.trim(), semesterId: toSemesterId(semester) },
  });
  return toUiBank(data);
}
