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

/** The newest commit that changed a path, or null. */
export function lastCommitTouching(root: string, path: string): string | null {
  try {
    return git(root, ['log', '-1', '--format=%H', '--', path]) || null;
  } catch {
    return null;
  }
}

/** Files under these paths that changed since a commit, in commits and in the working tree. */
export function changedSince(root: string, commit: string, paths: string[]): string[] {
  try {
    return lines(git(root, ['diff', '--name-only', commit, '--', ...paths]));
  } catch {
    return [];
  }
}

/** Pull requests merged since a commit (or ever, with null), oldest first, from GitHub's merge commits. */
export function mergedPullsSince(root: string, commit: string | null): Array<{ number: number; title: string }> {
  try {
    const log = git(root, ['log', '--merges', '--reverse', '--format=%s%x1f%b%x1f%P%x1e', ...(commit ? [`${commit}..HEAD`] : [])]);
    return log.split('\x1e').map((e) => e.trim()).filter(Boolean).flatMap((e) => {
      const [subject = '', body = '', parents = ''] = e.split('\x1f');
      const m = /^Merge pull request #(\d+) /.exec(subject);
      if (!m) return [];
      // GitHub puts the pull request's title in the body; an empty one falls back to the merged branch's last commit.
      const branch = parents.trim().split(' ')[1];
      const title = body.trim().split('\n')[0] || (branch ? git(root, ['log', '-1', '--no-merges', '--format=%s', branch]).trim() : '') || subject;
      return [{ number: Number(m[1]), title }];
    });
  } catch {
    return [];
  }
}
