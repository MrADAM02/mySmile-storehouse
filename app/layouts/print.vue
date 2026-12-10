<template>
  <!-- Printable documents: no navigation; the page draws its own toolbar (hidden when printing). -->
  <div class="min-h-dvh bg-muted print:bg-white">
    <slot />
  </div>
</template>
