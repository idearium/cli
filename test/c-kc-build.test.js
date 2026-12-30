'use strict';

import { spawnSync } from 'node:child_process';
import { expect, it } from 'vitest';

// Exercise the command entry points without running Docker or changing state.
const driver = `
    const cli = require('./bin/lib/c');
    const local = { context: 'minikube', build: { tags: { 'demo/web': '1' } } };
    const environments = { local, remote: { context: 'gke_demo' } };
    cli.loadConfig = async () => ({
        docker: { locations: { web: {}, api: {} } },
        kubernetes: { environments },
    });
    cli.loadState = async () => ({
        env: process.env.TEST_ENV,
        kubernetes: { environments },
    });
    cli.storeState = async () => {};
    require('shelljs').exec = (cmd, callback) => {
        if (cmd === 'c project prefix -n') return { stdout: 'demo' };
        console.log(cmd);
        if (typeof callback === 'function') {
            callback(Number(process.env.BUILD_EXIT), '', 'build diagnostic');
        }
    };
    require('./bin/' + process.argv[1]);
`;

const run = (args, environment, host = '', exit = 0) =>
    spawnSync(process.execPath, ['-e', driver, ...args], {
        encoding: 'utf8',
        env: {
            ...process.env,
            BUILD_EXIT: String(exit),
            DOCKER_HOST: host,
            TEST_ENV: environment,
        },
    });

it.each(['-s', '-c'])('warns once per Minikube build (%s)', (mode) => {
    const result = run(['c-kc-build.js', 'all', mode], 'local');

    expect(result.status).toBe(0);
    expect(result.stderr).toContain('DOCKER_HOST');
    expect(result.stderr.match(/c mk docker-env/g)).toHaveLength(1);
    expect(result.stdout.match(/c d build/g)).toHaveLength(2);
});

it('stays quiet with a Docker host or a different context', () => {
    const args = ['c-kc-build.js', 'web'];

    for (const result of [
        run(args, 'local', 'tcp://demo'),
        run(args, 'remote'),
        run(args, 'unconfigured'),
    ]) {
        expect(result.status).toBe(0);
        expect(result.stderr).not.toContain('c mk docker-env');
    }
});

it('only skips the test run when the build fails, not on warnings', () => {
    const args = ['c-kc-test.js', 'web', '-b'];

    expect(run(args, 'local').stdout).toContain('docker run');
    const failed = run(args, 'local', '', 1);
    expect(failed.stdout).not.toContain('docker run');
    expect(failed.stderr).toContain('build diagnostic');
});
