import { buildSync, type BuildOptions } from 'esbuild';

type InlineBuilderOptions = {
  entryPoint: string;
  sourceMap?: BuildOptions['sourcemap'];
};

export const inlineBuilder = ({
  entryPoint,
  sourceMap,
}: InlineBuilderOptions) => {
  const result = buildSync({
    entryPoints: [entryPoint],
    external: ['@aws-appsync/utils'],
    target: 'esnext',
    platform: 'node',
    sourcesContent: false,
    bundle: true,
    write: false,
    format: 'esm',
    minify: false,
    sourcemap: sourceMap ? sourceMap : undefined,
  });
  const code = result.outputFiles[0].text;
  return code;
};
