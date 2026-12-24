import { describe, expect, it } from 'vitest';
import { normalizeConfig } from '../src/webdavSync';

describe('normalizeConfig', () => {
  it('规范化 WebDAV 配置', () => {
    const cfg = normalizeConfig({
      url: '  https://file.example.com:8443/dav/// ',
      username: ' files ',
      password: 'secret',
      dir: ' /_private/caihe/ ',
      autoSync: 1 as unknown as boolean,
    });
    expect(cfg).toEqual({
      url: 'https://file.example.com:8443/dav/',
      username: 'files',
      password: 'secret',
      dir: '_private/caihe',
      autoSync: true,
    });
  });

  it('云端目录为空时回退 caihe', () => {
    const cfg = normalizeConfig({ url: 'https://x.test/', username: 'u', password: 'p', dir: ' / ', autoSync: false });
    expect(cfg.dir).toBe('caihe');
    expect(cfg.autoSync).toBe(false);
  });
});
