import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const MAILBOX_DIR = join(process.cwd(), ".agents", "mailbox");

export interface Mail {
	from: string;
	to: string;
	content: string;
	timestamp: string;
}

async function ensureDir(): Promise<void> {
	await mkdir(MAILBOX_DIR, { recursive: true });
}

function mailboxPath(agentName: string): string {
	return join(MAILBOX_DIR, `${agentName}.jsonl`);
}

export async function sendMail(mail: Mail): Promise<void> {
	await ensureDir();
	await appendFile(mailboxPath(mail.to), `${JSON.stringify(mail)}\n`, "utf-8");
}

export async function readMail(agentName: string): Promise<Mail[]> {
	await ensureDir();
	const filePath = mailboxPath(agentName);
	let content: string;
	try {
		content = await readFile(filePath, "utf-8");
	} catch {
		return [];
	}
	const mails: Mail[] = [];
	for (const line of content.split("\n")) {
		if (!line.trim()) continue;
		mails.push(JSON.parse(line) as Mail);
	}
	// Clear mailbox after reading
	await writeFile(filePath, "", "utf-8");
	return mails;
}
