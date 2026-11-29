const crypto = require('crypto');
const babel = require('@babel/core');
const { parse, compileScript, compileTemplate } = require('@vue/compiler-sfc');

module.exports = {
  process(source, filename) {
    const { descriptor, errors } = parse(source, { filename });
    if (errors.length > 0) {
      throw new Error(errors.map((e) => e.message).join('\n'));
    }

    const id = crypto.createHash('md5').update(filename).digest('hex').slice(0, 8);
    let sfcCode = '';

    if (descriptor.scriptSetup) {
      const compiledScript = compileScript(descriptor, {
        id,
        inlineTemplate: true,
      });
      sfcCode = compiledScript.content;
    } else if (descriptor.script) {
      let script = descriptor.script.content;
      if (descriptor.template) {
        const template = compileTemplate({
          id,
          source: descriptor.template.content,
          filename,
          compilerOptions: { mode: 'module' },
        });
        script = script.replace(/export\s+default\s+/, 'const _sfc_main = ');
        sfcCode = `${template.code}\n${script}\n_sfc_main.render = render;\nexport default _sfc_main;`;
      } else {
        sfcCode = script;
      }
    } else if (descriptor.template) {
      const template = compileTemplate({
        id,
        source: descriptor.template.content,
        filename,
        compilerOptions: { mode: 'module' },
      });
      sfcCode = `${template.code}\nexport default { render };`;
    } else {
      sfcCode = 'export default {};';
    }

    const transformed = babel.transformSync(sfcCode, {
      filename: `${filename}.ts`,
      presets: [
        [
          '@babel/preset-env',
          {
            targets: { node: 'current' },
            modules: 'commonjs',
          },
        ],
        '@babel/preset-typescript',
      ],
      plugins: ['babel-plugin-transform-vite-meta-env'],
      sourceMaps: true,
    });

    return {
      code: transformed.code,
      map: transformed.map,
    };
  },
  getCacheKey(source, filename) {
    return crypto.createHash('md5').update(source).update(filename).digest('hex');
  },
};
