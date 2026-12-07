<script lang="ts">
  import { generatedTranslation } from '../../i18n/generated-translations';
  import fr from '../../translations/gdpr/fr';
  import en from '../../translations/gdpr/en';
  import type { Scope } from './consent-client';
  import ConsentOutlet from './ConsentOutlet.svelte';
  import { apiBaseUrl } from '../../api/client';
  import { fetchEditorialPolicy, type EditorialPolicy } from './privacy-editorial';

  let { scope, language = 'en' }: { scope: Scope; language?: string } = $props();
  function label(key: keyof typeof fr): string {
    return generatedTranslation(language, scope + '.gdpr.' + key)
      ?? (language.trim().toLowerCase().replace(/_/g, '-').split('-')[0] === 'fr' ? fr[key] : en[key]);
  }
  let editorial = $state<EditorialPolicy|null>(null);
  let policyStatus = $state<'loading'|'legacy'|'ready'|'failed'>('loading');
  $effect(()=>{
    const requestedScope=scope,requestedLanguage=language;
    const controller=new AbortController();
    editorial=null;policyStatus='loading';
    void (async()=>{
      try{
        const result=await fetchEditorialPolicy(requestedScope,requestedLanguage,apiBaseUrl(),controller.signal);
        if(!controller.signal.aborted){editorial=result;policyStatus=result?'ready':'legacy';}
      }catch{if(!controller.signal.aborted)policyStatus='failed';}
    })();
    return ()=>controller.abort();
  });
  const address = $derived(label('rightsEmail').trim());
  // A configured single public mailbox, never an arbitrary URI or extra headers.
  const validAddress = $derived(address.length <= 254 && /^[A-Za-z0-9._+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(address));
  const contact = $derived(validAddress ? 'mailto:' + address + '?subject=' + encodeURIComponent(label('requestSubject')) : null);
</script>

<svelte:head><title>{editorial?.title ?? label('policyTitle')}</title></svelte:head>
<main class="policy">
  <h1>{editorial?.title ?? label('policyTitle')}</h1>
  {#if editorial}
    <section lang={editorial.locale} class="editorial-policy">
      <!-- Contents returns the sanitized exact published legal revision. -->
      <!-- eslint-disable-next-line svelte/no-at-html-tags -->
      {@html editorial.body}
    </section>
  {:else if policyStatus==='loading'}
    <p role="status">{label('policyLoading')}</p>
  {:else}
    {#if policyStatus==='failed'}<p role="status">{label('policyUnavailable')}</p>{/if}
    <section>
      <h2>{label('dataHeading')}</h2>
      <p>{label('dataText')}</p>
    </section>
  {/if}
  <section>
    <h2>{label('cookiesHeading')}</h2>
    {#if policyStatus==='legacy'||policyStatus==='failed'}<p>{label('cookiesText')}</p>{/if}
    <ConsentOutlet {scope} {language} />
  </section>
  <section>
    <h2>{label('rightsHeading')}</h2>
    {#if policyStatus==='legacy'||policyStatus==='failed'}<p>{label('rightsText')}</p>{/if}
    {#if contact}
      <p>
        <!-- Mailto is an external protocol, not a SvelteKit route. -->
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
        <a href={contact}>{label('contactLabel')} ({address})</a>
      </p>
    {:else}
      <p>{label('contactUnavailable')}</p>
    {/if}
  </section>
</main>

<style>
  .policy { max-width: 52rem; margin: 0 auto; padding: 2rem 1.25rem; color: CanvasText; background: Canvas; }
  section { margin-block: 2rem; }
  p { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.65; }
  a { color: LinkText; }
  a:focus-visible { outline: 2px solid Highlight; outline-offset: 3px; }
</style>
