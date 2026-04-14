<script lang="ts">
  interface Props {
    score: number;
  }

  let { score }: Props = $props();

  let color = $derived(
    score >= 80 ? '#22c55e' : score >= 50 ? '#eab308' : '#ef4444'
  );

  let label = $derived(
    score >= 80 ? 'Great!' : score >= 50 ? 'Getting there' : 'Keep trying'
  );
</script>

<div class="gauge">
  <div class="gauge-ring" style="--score-color: {color}">
    <svg viewBox="0 0 100 100">
      <circle
        cx="50"
        cy="50"
        r="42"
        fill="none"
        stroke="#27272a"
        stroke-width="8"
      />
      <circle
        cx="50"
        cy="50"
        r="42"
        fill="none"
        stroke={color}
        stroke-width="8"
        stroke-linecap="round"
        stroke-dasharray={`${(score / 100) * 264} 264`}
        transform="rotate(-90 50 50)"
        class="progress"
      />
    </svg>
    <div class="gauge-text">
      <span class="gauge-value" style="color: {color}">{score}</span>
      <span class="gauge-unit">%</span>
    </div>
  </div>
  <span class="gauge-label" style="color: {color}">{label}</span>
</div>

<style>
  .gauge {
    display: flex;
    align-items: center;
    gap: 12px;
    flex: 1;
  }

  .gauge-ring {
    position: relative;
    width: 64px;
    height: 64px;
    flex-shrink: 0;
  }

  .gauge-ring svg {
    width: 100%;
    height: 100%;
  }

  .progress {
    transition: stroke-dasharray 0.3s ease;
  }

  .gauge-text {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .gauge-value {
    font-size: 18px;
    font-weight: 700;
  }

  .gauge-unit {
    font-size: 11px;
    color: #a1a1aa;
    margin-left: 1px;
  }

  .gauge-label {
    font-size: 14px;
    font-weight: 600;
  }
</style>
