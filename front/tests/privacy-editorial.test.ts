import { describe,expect,it,vi } from 'vitest';
import { fetchEditorialPolicy,policyLocale } from './privacy-editorial';
const content={id:'a'.repeat(32),kind:'legal',locale:'fr',revision:1,title:'Policy',body:'<p>Public</p>'};
describe('editorial privacy',()=>{
  it('uses the exact ISO locale and never transmits credentials',async()=>{
    const fetcher=vi.fn<typeof fetch>(async()=>new Response(JSON.stringify({data:content})));
    await expect(fetchEditorialPolicy('front','fr-FR','https://api.example.test',new AbortController().signal,fetcher)).resolves.toMatchObject({locale:'fr',revision:1});
    expect(fetcher.mock.calls[0][0]).toBe('https://api.example.test/apiopen/contents/front/fr/key/gdpr.privacy_policy');
    expect(fetcher.mock.calls[0][1]?.credentials).toBe('omit');
    expect(new Headers(fetcher.mock.calls[0][1]?.headers).has('Authorization')).toBe(false);
    expect(policyLocale('invalid locale')).toBeNull();
  });
  it('does not request another language when no publication exists',async()=>{
    const fetcher=vi.fn<typeof fetch>(async()=>new Response('{}',{status:404}));
    await expect(fetchEditorialPolicy('app','fr','https://api.example.test',new AbortController().signal,fetcher)).resolves.toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('rejects mismatched locale and non-legal data',async()=>{
    for(const data of [{...content,locale:'en'},{...content,kind:'page'}]){
      await expect(fetchEditorialPolicy('front','fr','https://api.example.test',new AbortController().signal,async()=>new Response(JSON.stringify({data})))).rejects.toThrow();
    }
  });
});
