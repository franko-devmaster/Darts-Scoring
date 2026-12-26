import { version } from '../package.json';

/** Remplacé au build par l'option `define` (angular.json, puis `--define` en CI). */
declare const BUILD_COMMIT: string;

export const BUILD_INFO = { version, commit: BUILD_COMMIT.slice(0, 7) };
