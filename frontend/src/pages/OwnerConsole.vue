<template>
  <section class="space-y-6">
    <header class="rounded-2xl border border-indigo-200 bg-gradient-to-br from-slate-950 via-indigo-950 to-indigo-800 p-6 text-white shadow-sm sm:p-8">
      <p class="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-200">Private control room</p>
      <h1 class="mt-2 text-3xl font-bold tracking-tight">Owner Console</h1>
      <p class="mt-2 max-w-2xl text-sm leading-6 text-indigo-100">Your system-owner account is protected from administrator account actions. Sign in normally and manage the school through the existing administrative tools.</p>
      <div class="mt-5 flex flex-wrap gap-3">
        <router-link to="/account-management" class="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-indigo-950 hover:bg-indigo-50">Manage accounts</router-link>
        <router-link to="/admin-dashboard" class="rounded-lg border border-indigo-300 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">Open admin dashboard</router-link>
        <router-link to="/audit-logs" class="rounded-lg border border-indigo-300 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">Review audit logs</router-link>
      </div>
    </header>

    <div v-if="errorMessage" class="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">{{ errorMessage }}</div>

    <section class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p class="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-700">Access overview</p>
          <h2 class="mt-1 text-xl font-bold text-slate-950">Administrator accounts</h2>
          <p class="mt-1 text-sm text-slate-600">Review administrator access. Create or manage accounts in Account Management.</p>
        </div>
        <button type="button" :disabled="loading" class="btn-secondary px-4 py-2 text-sm font-semibold disabled:opacity-50" @click="loadAdmins">
          {{ loading ? 'Refreshing…' : 'Refresh' }}
        </button>
      </div>

      <div v-if="loading && !admins.length" class="py-8 text-center text-sm text-slate-500">Loading administrator accounts…</div>
      <div v-else-if="!admins.length" class="mt-5 rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-600">No administrator accounts have been created yet.</div>
      <div v-else class="mt-5 overflow-x-auto">
        <table class="w-full min-w-[36rem] text-left text-sm">
          <thead class="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
            <tr><th class="px-3 py-3 font-semibold">Administrator</th><th class="px-3 py-3 font-semibold">Status</th><th class="px-3 py-3 font-semibold">MFA</th><th class="px-3 py-3 font-semibold">Last sign-in</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="admin in admins" :key="admin.user_id">
              <td class="px-3 py-3">
                <p class="font-semibold text-slate-900">{{ admin.administrator?.full_name || admin.email }}</p>
                <p class="text-xs text-slate-500">{{ admin.email }}</p>
              </td>
              <td class="px-3 py-3">
                <span :class="admin.disabled_at ? 'bg-slate-100 text-slate-700' : 'bg-emerald-100 text-emerald-800'" class="rounded-full px-2.5 py-1 text-xs font-semibold">
                  {{ admin.disabled_at ? 'Disabled' : 'Active' }}
                </span>
              </td>
              <td class="px-3 py-3 text-slate-700">{{ admin.mfa_enabled ? 'Enabled' : 'Not enabled' }}</td>
              <td class="px-3 py-3 text-slate-600">{{ admin.last_login ? new Date(admin.last_login).toLocaleString() : 'Never' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <aside class="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
      <h2 class="font-bold">Protect your owner access</h2>
      <p class="mt-1 leading-6">Change the temporary password at first sign-in and enroll MFA before continuing. The owner account is created through the trusted backend setup command; administrators cannot create, view, disable, or reset it.</p>
    </aside>
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { fetchOwnerAdmins } from '../api.js'
import { authStore } from '../store/auth.js'

const admins = ref([])
const loading = ref(false)
const errorMessage = ref('')

async function loadAdmins() {
  loading.value = true
  errorMessage.value = ''
  const result = await fetchOwnerAdmins(authStore.token.value)
  if (!result.ok) errorMessage.value = result.error || 'Unable to load administrator accounts.'
  else admins.value = result.data || []
  loading.value = false
}

onMounted(loadAdmins)
</script>
