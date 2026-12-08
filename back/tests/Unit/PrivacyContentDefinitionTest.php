<?php

declare(strict_types=1);

namespace SymSvel\Module\Gdpr\Tests\Unit;

use PHPUnit\Framework\TestCase;
use Symfony\Component\DependencyInjection\ContainerBuilder;
use Symfony\Component\DependencyInjection\Loader\Configurator\ContainerConfigurator;
use SymSvel\Module\Contents\Declaration\ContentDefinitionProvider;
use SymSvel\Module\Gdpr\Editorial\PrivacyContentDefinitionProvider;
use SymSvel\Module\Gdpr\GdprBundle;

final class PrivacyContentDefinitionTest extends TestCase
{
    public function testRegistrationMatchesActualInstalledContract(): void
    {
        $builder = new ContainerBuilder();
        $configurator = (new \ReflectionClass(ContainerConfigurator::class))->newInstanceWithoutConstructor();
        (new GdprBundle())->loadExtension([], $configurator, $builder);
        self::assertSame(interface_exists(ContentDefinitionProvider::class), $builder->hasDefinition(PrivacyContentDefinitionProvider::class));
    }

    public function testActualContentsContractWhenAvailable(): void
    {
        $contract = getenv('SYMSVEL_CONTENTS_CONTRACT_DIR');
        if (!interface_exists(ContentDefinitionProvider::class) && is_string($contract) && $contract !== '') {
            require_once $contract.'/ContentDefinitionProvider.php';
            require_once $contract.'/ContentDefinition.php';
        }
        if (!interface_exists(ContentDefinitionProvider::class)) {
            self::markTestSkipped('Optional Contents contract is absent.');
        }
        $builder = new ContainerBuilder();
        $configurator = (new \ReflectionClass(ContainerConfigurator::class))->newInstanceWithoutConstructor();
        (new GdprBundle())->loadExtension([], $configurator, $builder);
        self::assertTrue($builder->getDefinition(PrivacyContentDefinitionProvider::class)->hasTag('symsvel.contents.definition_provider'));
        $definitions = iterator_to_array((new PrivacyContentDefinitionProvider())->definitions());
        self::assertCount(1, $definitions);
        self::assertSame('gdpr.privacy_policy',$definitions[0]->key);
        self::assertSame('legal',$definitions[0]->kind);
        self::assertSame(['app','front'],$definitions[0]->scopes);
        foreach (['fr','en'] as $locale) {
            $source = file_get_contents(dirname(__DIR__,3).'/bo/src/lib/translations/'.$locale.'.ts');
            $dictionary = json_decode(substr(trim($source),15,-10),true,16,JSON_THROW_ON_ERROR);
            self::assertNotEmpty($dictionary['privacyPolicy']);
            self::assertSame('bo.gdpr.privacyPolicy',$definitions[0]->labelKey);
        }
    }
}
