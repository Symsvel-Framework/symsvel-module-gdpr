<script lang="ts">
  import { getContext, type Snippet } from 'svelte';
  import { generatedTranslation } from '../../i18n/generated-translations';
  import fr from '../../translations/gdpr/fr';
  import en from '../../translations/gdpr/en';
  import type { Scope } from './consent-client';
  let { profile = false, scope = 'app', language = 'fr' }: { profile?: boolean; scope?: Scope; language?: string } = $props();
  const content = getContext<Snippet<[boolean]> | undefined>('symsvel.gdpr.preferences');
  const unavailable = $derived(generatedTranslation(language, scope + '.gdpr.unavailable')
    ?? (language.toLowerCase().startsWith('en') ? en.unavailable : fr.unavailable));
</script>
{#if content}
  {@render content(profile)}
{:else}
  <p role="alert">{unavailable}</p>
{/if}
