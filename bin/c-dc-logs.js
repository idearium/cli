'use strict';

const program = require('commander');
const { createInterface } = require('readline');
const { stripVTControlCharacters } = require('util');
const { npmAuthToken, reportError, spawnWithExitCode } = require('./lib/c');

program
    .arguments('[service]')
    .option(
        '--level <level>',
        'Show only lines at this log level (case insensitive).'
    )
    .parse(process.argv);

const logLevel = (line) => {
    // Ignore Compose's service prefix and colours only while matching.
    const message = stripVTControlCharacters(line)
        .replace(/^\s*[\w.-]+\s*\|\s*/, '')
        .trimStart();

    if (message.startsWith('{')) {
        try {
            const { severity = '', level = severity } = JSON.parse(message);
            return String(level).toLowerCase();
        } catch (err) {
            // A plain text line can also start with a brace.
        }
    }

    // Match the first level marker, before any levels mentioned in the text.
    const match = message.match(
        /\b(?:level|severity)\s*[:=]\s*["']?([\w-]+)|\b(trace|debug|info|notice|warn|warning|error|critical|fatal|panic)\b/i
    );

    return match && (match[1] || match[2]).toLowerCase();
};

const filterLogs = (input, output, level) => {
    const lines = createInterface({ input, crlfDelay: Infinity });

    lines.on('line', (line) => {
        if (logLevel(line) !== level) {
            return;
        }

        if (!output.write(`${line}\n`) && !input.isPaused()) {
            lines.pause();
            output.once('drain', () => lines.resume());
        }
    });
};

npmAuthToken()
    .then((token) => {
        const [service] = program.args;
        const args = ['logs', '-f'];

        if (service) {
            args.push(service);
        }

        const level = program.level && program.level.toLowerCase();
        const child = spawnWithExitCode({
            args,
            command: 'docker-compose',
            env: Object.assign({}, process.env, { NPM_AUTH_TOKEN: token }),
            stdio: level ? ['inherit', 'pipe', 'pipe'] : 'inherit',
        });

        if (level) {
            filterLogs(child.stdout, process.stdout, level);
            filterLogs(child.stderr, process.stderr, level);
        }
    })
    .catch((err) => reportError(err, false, true));
