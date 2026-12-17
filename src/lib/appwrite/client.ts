import "server-only";

import { Account, Client, ID } from "appwrite";

export function getAppwriteConfig() {
  const endpoint = (process.env.APPWRITE_ENDPOINT || "").trim();
  const projectId = (process.env.APPWRITE_PROJECT_ID || "").trim();
  return { endpoint, projectId };
}

export function isAppwriteConfigured() {
  const { endpoint, projectId } = getAppwriteConfig();
  return Boolean(endpoint && projectId);
}

export function createAppwriteAccount() {
  const { endpoint, projectId } = getAppwriteConfig();
  if (!endpoint || !projectId) {
    throw new Error("APPWRITE_ENDPOINT + APPWRITE_PROJECT_ID required");
  }
  const client = new Client().setEndpoint(endpoint).setProject(projectId);
  return { client, account: new Account(client), ID };
}
