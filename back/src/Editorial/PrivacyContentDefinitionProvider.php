<?php

declare(strict_types=1);

namespace SymSvel\Module\Gdpr\Editorial;

use SymSvel\Module\Contents\Declaration\ContentDefinition;
use SymSvel\Module\Contents\Declaration\ContentDefinitionProvider;

/** Loaded only if Contents is installed. No legal text is provided by this declaration. */
final class PrivacyContentDefinitionProvider implements ContentDefinitionProvider
{
    public function definitions(): iterable
    {
        yield new ContentDefinition('gdpr.privacy_policy', 'legal', ['app', 'front'], 'bo.gdpr.privacyPolicy');
    }
}
