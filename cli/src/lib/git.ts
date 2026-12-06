import { execFileSync } from 'node:child_process';

function git(root: string, args: string[]): string {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

export function isGitRepo(root: string): boolean {
  try {
    return git(root, ['rev-parse', '--is-inside-work-tree']) === 'true';
  } catch {
    return false;
  }
}

const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean);

export function headCommit(root: string): string | null {
  try {
    return git(root, ['rev-parse', 'HEAD']);
  } catch {
    return null; // no commits yet
  }
}

// Files changed in commits on this branch since it left `base` (what a pull request contains).
export function changedSinceBase(root: string, base: string): string[] {
  return lines(git(root, ['diff', '--name-only', `${base}...HEAD`]));
}

// Files that differ from `commit` in the working tree, plus untracked files.
export function changedInWorkingTree(root: string, commit: string | null): string[] {
  const tracked = commit ? lines(git(root, ['diff', '--name-only', commit])) : [];
  const untracked = lines(git(root, ['ls-files', '--others', '--exclude-standard']));
  return [...new Set([...tracked, ...untracked])];
}

export interface Commit {
  hash: string;
  date: string;
  author: string;
  subject: string;
}

export function commitsSince(root: string, since: string): Commit[] {
  try {
    return lines(git(root, ['log', `--since=${since} 00:00`, '--date=short', '--pretty=format:%h%x09%ad%x09%an%x09%s'])).map((l) => {
      const [hash = '', date = '', author = '', subject = ''] = l.split('\t');
      return { hash, date, author, subject };
    });
  } catch {
    return [];
  }
}
