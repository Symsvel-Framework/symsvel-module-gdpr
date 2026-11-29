<?php

declare(strict_types=1);

namespace SymSvel\Module\Gdpr\Consent;

/** Latest complete selection, independent of the account and tracker modules. */
final readonly class ConsentSnapshot
{
    public \DateTimeImmutable $decidedAt;
    public \DateTimeImmutable $expiresAt;

    /** @param array<string, array{revision: int, granted: bool, accepted_at?: string}> $choices */
    public function __construct(
        public string $scope,
        public string $version,
        public array $choices,
        \DateTimeImmutable $decidedAt,
        \DateTimeImmutable $expiresAt,
    ) {
        if (!in_array($scope, ['app', 'front'], true)
            || !preg_match('/^[a-f0-9]{32}$/D', $version)
            || $expiresAt <= $decidedAt || count($choices) > 250) {
            throw new \InvalidArgumentException('Invalid consent snapshot.');
        }
        $utc = new \DateTimeZone('UTC');
        $this->decidedAt = $decidedAt->setTimezone($utc);
        $this->expiresAt = $expiresAt->setTimezone($utc);
        foreach ($choices as $subject => $choice) {
            if (!is_string($subject) || !is_array($choice) || count($choice) !== (array_key_exists('accepted_at', $choice) ? 3 : 2)
                || !is_int($choice['revision'] ?? null) || !is_bool($choice['granted'] ?? null)) {
                throw new \InvalidArgumentException('Invalid consent choice.');
            }
            if (array_key_exists('accepted_at', $choice)) {
                $date = $choice['accepted_at'];
                if (!$choice['granted'] || !is_string($date)
                    || !preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+00:00$/D', $date)) {
                    throw new \InvalidArgumentException('Invalid consent acceptance date.');
                }
                $parsed = new \DateTimeImmutable($date);
                if ($parsed->format(DATE_ATOM) !== $date || $parsed > $this->decidedAt) {
                    throw new \InvalidArgumentException('Invalid consent acceptance date.');
                }
            }
            new ConsentDecision($scope, $subject, $choice['revision'], $choice['granted'], $this->decidedAt, $this->expiresAt);
        }
    }

    /** Date of the current grant, independent of changes to other purposes. */
    public function acceptedAt(string $subject): ?\DateTimeImmutable
    {
        $choice = $this->choices[$subject] ?? null;
        if ($choice === null || !$choice['granted']) {
            return null;
        }
        // Legacy snapshots recorded only the last whole-selection confirmation.
        return isset($choice['accepted_at']) ? new \DateTimeImmutable($choice['accepted_at']) : $this->decidedAt;
    }

    public function decision(string $subject): ?ConsentDecision
    {
        $choice = $this->choices[$subject] ?? null;
        return $choice === null ? null : new ConsentDecision(
            $this->scope, $subject, $choice['revision'], $choice['granted'], $this->decidedAt, $this->expiresAt,
        );
    }
}
