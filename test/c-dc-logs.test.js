'use strict';

import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const cli = fileURLToPath(new URL('../bin/c.js', import.meta.url));

// Exercise both Commander dispatch layers without running Docker Compose.
const compose = `#!/bin/sh
echo "$@" > args
echo 'app_1 | INFO no error occurred'
echo 'error-1 | started'
echo 'app_1 | {"msg":"error without a level"}'
echo 'app_1 | {"severity":"Warn","message":"retry"}' >&2
echo 'app_1 | INFO error level: error failed'
echo 'app_1 | [ERROR] failed'
printf 'app_1 | \\033[31mER'
printf 'ROR\\033[0m highlighted\\n'
echo 'app_1 | level=warn retrying' >&2
echo 'app_1 | {"msg":"previous level=info","level":"error"}' >&2
printf 'app_1 | Error: final line'
exit "$COMPOSE_EXIT"
`;

const logs = (args, exit = 0) => {
    const cwd = mkdtempSync(join(tmpdir(), 'c-dc-logs-'));

    try {
        writeFileSync(join(cwd, '.npmrc'), '');
        writeFileSync(join(cwd, 'docker-compose'), compose, { mode: 0o755 });

        const result = spawnSync(
            process.execPath,
            [cli, 'dc', 'logs', ...args],
            {
                cwd,
                encoding: 'utf8',
                env: {
                    COMPOSE_EXIT: String(exit),
                    HOME: cwd,
                    PATH: `${cwd}:${process.env.PATH}`,
                },
                timeout: 5000,
            }
        );

        expect(result.error).toBeUndefined();
        return {
            args: readFileSync(join(cwd, 'args'), 'utf8').trim(),
            ...result,
        };
    } finally {
        rmSync(cwd, { force: true, recursive: true });
    }
};

it('filters a service by level while keeping stdout and stderr separate', () => {
    const result = logs(['app', '--level=error']);

    expect(result.status).toBe(0);
    expect(result.args).toBe('logs -f app');
    expect(result.stdout).toBe(
        'app_1 | [ERROR] failed\napp_1 | \x1b[31mERROR\x1b[0m highlighted\napp_1 | Error: final line\n'
    );
    expect(result.stderr).toBe(
        'app_1 | {"msg":"previous level=info","level":"error"}\n'
    );
});

it('filters all services and propagates a non-zero Compose exit', () => {
    const result = logs(['--level', 'WARN'], 3);

    expect(result.status).toBe(3);
    expect(result.args).toBe('logs -f');
    expect(result.stdout).toBe('');
    expect(result.stderr).toBe(
        'app_1 | {"severity":"Warn","message":"retry"}\napp_1 | level=warn retrying\n'
    );
});

it('passes through the original output without a level', () => {
    const result = logs([]);

    expect(result.status).toBe(0);
    expect(result.args).toBe('logs -f');
    expect(result.stdout).toContain('INFO no error occurred');
    expect(result.stdout.endsWith('Error: final line')).toBe(true);
    expect(result.stderr).toContain('level=warn retrying');
});
