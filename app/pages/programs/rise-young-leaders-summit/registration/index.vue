<script setup lang="ts">
import * as z from 'zod'
import type { FormSubmitEvent } from '@nuxt/ui'

definePageMeta({ layout: 'empty-white' })

useSeoMeta({ title: 'RYLS Registration - Rise Social' })
useHead({ bodyAttrs: { class: 'ryls-blue-theme' } })

const store = useRylsRegistration()
const router = useRouter()
const toast = useToast()
const { saveDraft, loadDraft, isDraftLoading, draftError } = useRylsDraft()
const { trackRylsLeadInBrowser } = useMetaTracking()
const hasDraftRestored = ref(false)
const isSavingDraft = ref(false)
const isRestoreReady = ref(false)
const formRenderKey = ref(0)

onMounted(() => {
  capturePostHogEvent('ryls.registration_viewed', {
    page: 'registration_start'
  })
})

const genderValues = GENDER_OPTIONS.map(o => o.value) as [string, ...string[]]
const discoverValues = DISCOVER_SOURCES.map(o => o.value) as [string, ...string[]]
const scholarshipValues = SCHOLARSHIP_TYPES.map(o => o.value) as [string, ...string[]]

const schema = z
  .object({
    fullName: z.string().min(1, 'Required field'),
    email: z.string().email('Invalid email'),
    residence: z.string().min(1, 'Required field'),
    nationality: z.string().min(1, 'Required field'),
    secondNationality: z.string().optional(),
    whatsapp: z.string().min(1, 'Required field'),
    institution: z.string().min(1, 'Required field'),
    dateOfBirth: z.string().min(1, 'Required field'),
    gender: z.enum(genderValues, { message: 'Please select one option' }),
    discoverSource: z.enum(discoverValues, { message: 'Please select one option' }),
    discoverOtherText: z.string().optional(),
    scholarshipType: z.enum(scholarshipValues, { message: 'Please select one option' }),
  })
  .refine(
    (data) => {
      if (data.discoverSource === 'OTHER' && (!data.discoverOtherText || !data.discoverOtherText.trim())) {
        return false
      }
      return true
    },
    {
      message: 'Please specify',
      path: ['discoverOtherText'],
    },
  )

type Schema = z.output<typeof schema>

const state = reactive<Partial<Schema>>({
  fullName: store.step1.fullName || '',
  email: store.step1.email || '',
  residence: store.step1.residence || '',
  nationality: store.step1.nationality || '',
  secondNationality: store.step1.secondNationality || '',
  whatsapp: store.step1.whatsapp || '',
  institution: store.step1.institution || '',
  dateOfBirth: store.step1.dateOfBirth || '',
  gender: store.step1.gender || undefined,
  discoverSource: store.step1.discoverSource || undefined,
  discoverOtherText: store.step1.discoverOtherText || '',
  scholarshipType: store.step1.scholarshipType || undefined,
})

function applyStep1ToState(payload: Partial<Schema>) {
  Object.assign(state, {
    fullName: payload.fullName || '',
    email: payload.email || '',
    residence: payload.residence || '',
    nationality: payload.nationality || '',
    secondNationality: payload.secondNationality || '',
    whatsapp: payload.whatsapp || '',
    institution: payload.institution || '',
    dateOfBirth: payload.dateOfBirth || '',
    gender: payload.gender || undefined,
    discoverSource: payload.discoverSource || undefined,
    discoverOtherText: payload.discoverOtherText || '',
    scholarshipType: payload.scholarshipType || undefined,
  })
}

function getStringValue(record: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'string') {
      return value
    }
  }
  return ''
}

function getYesNoValue(record: Record<string, unknown>, ...keys: string[]): 'YES' | 'NO' | '' {
  for (const key of keys) {
    const value = record[key]
    if (value === 'YES' || value === 'NO') {
      return value
    }
    if (typeof value === 'boolean') {
      return value ? 'YES' : 'NO'
    }
  }
  return ''
}

onMounted(async () => {
  store.setSubmissionCompleted(false)
  try {
    if (store.step1.fullName) {
      applyStep1ToState(store.step1)
      return
    }

    const draft = await loadDraft()
    if (draft?.formData) {
      const fd = draft.formData as Record<string, unknown>
      const step1Source = (fd.step1 && typeof fd.step1 === 'object'
        ? fd.step1
        : fd) as Record<string, unknown>

      const normalizedStep1 = {
        fullName: getStringValue(step1Source, 'fullName', 'full_name'),
        email: getStringValue(step1Source, 'email'),
        residence: getStringValue(step1Source, 'residence'),
        nationality: getStringValue(step1Source, 'nationality'),
        secondNationality: getStringValue(step1Source, 'secondNationality', 'second_nationality'),
        whatsapp: getStringValue(step1Source, 'whatsapp'),
        institution: getStringValue(step1Source, 'institution'),
        dateOfBirth: getStringValue(step1Source, 'dateOfBirth', 'date_of_birth'),
        gender: getStringValue(step1Source, 'gender'),
        discoverSource: getStringValue(step1Source, 'discoverSource', 'discover_source'),
        discoverOtherText: getStringValue(step1Source, 'discoverOtherText', 'discover_other_text'),
        scholarshipType: getStringValue(step1Source, 'scholarshipType', 'scholarship_type'),
      }

      if (normalizedStep1.fullName || normalizedStep1.email || normalizedStep1.scholarshipType) {
        store.setStep1(normalizedStep1)
        applyStep1ToState(normalizedStep1)
      }
      const passportNumber = getStringValue(fd, 'passportNumber', 'passport_number')
      if (passportNumber) {
        store.setSelfFundedData({
          passportNumber,
          needVisa: getYesNoValue(fd, 'needVisa', 'need_visa'),
          headshotFile: getStringValue(fd, 'headshotFile', 'headshot_file', 'headshotFileId', 'headshot_file_id') || '',
          readPolicies: getYesNoValue(fd, 'readPolicies', 'read_policies'),
        })
      }
      if (fd.payment && typeof fd.payment === 'object') {
        const payment = fd.payment as Record<string, unknown>
        store.setPayment({
          id: typeof payment.id === 'string' ? payment.id : null,
          type: (payment.type as typeof store.payment.type) || null,
          status: (payment.status as typeof store.payment.status) || 'PENDING',
          paymentProof: typeof payment.paymentProof === 'string' ? payment.paymentProof : null,
          midtransData: (payment.midtransData as Record<string, unknown> | null) || null,
        })
      }

      hasDraftRestored.value = true
    }
  }
  finally {
    await nextTick()
    formRenderKey.value += 1
    isRestoreReady.value = true
  }
})

function onWhatsappInput(e: Event) {
  const input = e.target as HTMLInputElement
  const filtered = input.value.replace(/[^0-9+]/g, '')
  input.value = filtered
  state.whatsapp = filtered
}

async function onSubmit(event: FormSubmitEvent<Schema>) {
  if (isSavingDraft.value) return
  const values = event.data

  store.setStep1({
    fullName: values.fullName,
    email: values.email,
    residence: values.residence,
    nationality: values.nationality,
    secondNationality: values.secondNationality ?? '',
    whatsapp: values.whatsapp,
    institution: values.institution,
    dateOfBirth: values.dateOfBirth,
    gender: values.gender,
    discoverSource: values.discoverSource,
    discoverOtherText: values.discoverOtherText ?? '',
    scholarshipType: values.scholarshipType as 'FULLY_FUNDED' | 'SELF_FUNDED' | '',
  })

  isSavingDraft.value = true
  try {
    const saved = await saveDraft(2, { step1: values }, values.email, values.scholarshipType, trackRylsLeadInBrowser)
    if (!saved) {
      toast.add({ title: draftError.value ?? 'Failed to save registration', color: 'error' })
      return
    }
  }
  catch (error: unknown) {
    toast.add({ title: getApiErrorMessage(error, 'An error occurred'), color: 'error' })
    return
  }
  finally {
    isSavingDraft.value = false
  }

  const base = '/programs/rise-young-leaders-summit/registration'
  router.push(`${base}/payment`)
}
</script>

<template>
  <UPageSection :ui="{ container: 'py-10 md:py-12' }">
    <div class="mx-auto max-w-xl">
      <div class="mb-6">
        <NuxtImg
          src="/images/rise-young-leaders/2027/banner_ryls.jpeg"
          alt="Rise Young Leaders Summit Japan 2027 banner"
          class="w-full rounded-xl object-cover max-h-64 md:max-h-80"
        />
      </div>
      <header class="space-y-3 my-8">
        <h1 class="text-2xl md:text-3xl font-semibold mb-6">
          Rise Young Leaders Summit Japan 2027 - International Climate Change Leadership Forum
        </h1>
        <div class="text-sm space-y-2">
          Hello Rise Peeps, please fill out this form with accurate information and make sure you have a good internet connection.
        </div>
      </header>

      <hr class="my-6 border-gray-200">

      <div v-if="isDraftLoading || !isRestoreReady" class="space-y-6 py-2" aria-hidden="true">
        <div class="grid grid-cols-1 gap-6">
          <div class="space-y-3">
            <div class="h-4 w-28 rounded bg-gray-100" />
            <div class="h-11 w-full rounded-xl bg-gray-100" />
          </div>
          <div class="space-y-3">
            <div class="h-4 w-20 rounded bg-gray-100" />
            <div class="h-11 w-full rounded-xl bg-gray-100" />
          </div>
          <div class="space-y-3">
            <div class="h-4 w-40 rounded bg-gray-100" />
            <div class="h-11 w-full rounded-xl bg-gray-100" />
          </div>
          <div class="space-y-3">
            <div class="h-4 w-24 rounded bg-gray-100" />
            <div class="h-11 w-full rounded-xl bg-gray-100" />
          </div>
        </div>
      </div>

      <UForm
        v-else
        :key="formRenderKey"
        :schema="schema"
        :state="state"
        class="space-y-8 text-gray-700"
        @submit="onSubmit"
      >
        <div class="grid grid-cols-1 gap-6">
        <UFormField label="Full Name" name="fullName" required>
          <UInput v-model="state.fullName" placeholder="Your full name" class="w-full" />
        </UFormField>

        <UFormField label="Email" name="email" required>
          <UInput v-model="state.email" type="email" placeholder="Your email" class="w-full" />
        </UFormField>

        <UFormField label="City and Country of Residence" name="residence" required>
          <UInput v-model="state.residence" placeholder="City and Country of Residence" class="w-full" />
        </UFormField>

        <UFormField label="Nationality" name="nationality" required>
          <UInput v-model="state.nationality" placeholder="Your nationality" class="w-full" />
        </UFormField>

        <UFormField label="Second Nationality (if there's any)" name="secondNationality">
          <UInput v-model="state.secondNationality" placeholder="Second nationality" class="w-full" />
        </UFormField>

        <UFormField label="WhatsApp Number" name="whatsapp" required>
          <UInput
            :model-value="state.whatsapp"
            type="tel"
            placeholder="+62xxxxxxxxxxx"
            class="w-full"
            @input="onWhatsappInput"
          />
        </UFormField>

        <UFormField label="Institution (work place/university)" name="institution" required>
          <UInput v-model="state.institution" placeholder="Your institution" class="w-full" />
        </UFormField>

        <UFormField label="Date of Birth" name="dateOfBirth" required>
          <div class="relative w-full">
            <UInput
              v-model="state.dateOfBirth"
              type="date"
              class="w-full [&_input::-webkit-calendar-picker-indicator]:opacity-0 [&_input::-webkit-calendar-picker-indicator]:absolute [&_input::-webkit-calendar-picker-indicator]:right-3 [&_input::-webkit-calendar-picker-indicator]:w-4 [&_input::-webkit-calendar-picker-indicator]:h-4 [&_input::-webkit-calendar-picker-indicator]:cursor-pointer"
            />
            <UIcon
              name="i-ph-calendar-dots-bold"
              class="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted pointer-events-none"
            />
          </div>
        </UFormField>

        <UFormField label="Gender" name="gender" required>
          <URadioGroup
            v-model="state.gender"
            :items="GENDER_OPTIONS"
            value-key="value"
            label-key="label"
          />
        </UFormField>

        <div class="space-y-3">
          <UFormField label="Where did you find out about the Rise Young Leaders Summit 2027 program?" name="discoverSource" required>
            <URadioGroup
              v-model="state.discoverSource"
              :items="DISCOVER_SOURCES"
              value-key="value"
              label-key="label"
            />
          </UFormField>

          <UFormField v-if="state.discoverSource === 'OTHER'" name="discoverOtherText">
            <UInput v-model="state.discoverOtherText" placeholder="Please specify" class="w-full" />
          </UFormField>
        </div>

        <UFormField label="Which type of scholarship/invitation you choose" name="scholarshipType" required>
          <URadioGroup
            v-model="state.scholarshipType"
            :items="SCHOLARSHIP_TYPES"
            value-key="value"
            label-key="label"
          />
        </UFormField>

          <div class="flex items-center justify-end gap-3 pt-2">
            <UButton type="submit" class="px-6" :loading="isSavingDraft" :disabled="isSavingDraft">
              Next
            </UButton>
          </div>
        </div>
      </UForm>
    </div>
  </UPageSection>
</template>
