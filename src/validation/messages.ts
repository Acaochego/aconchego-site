// Mensagem para o tutor de cada código do contrato (registration.md › Códigos).
const MESSAGES: Record<string, string> = {
  required_field: 'Campo obrigatório.',
  field_too_long: 'Texto muito longo.',
  invalid_phone: 'Telefone inválido. Use DDD + número.',
  invalid_cpf: 'CPF inválido. Confira os números.',
  invalid_date: 'Data inválida ou no futuro.',
  invalid_number: 'Número inválido.',
  invalid_option: 'Opção inválida.',
  invalid_boolean: 'Responda sim ou não.',
  consent_required: 'É preciso aceitar a Política de Privacidade para enviar.',
  dogs_required: 'Cadastre pelo menos um cão.',
  // Fotos (WEB06) e link (D72): registration.md › Códigos.
  too_many_files: 'Só 1 foto do cão e até 5 fotos do cartão de vacina.',
  invalid_storage_key: 'Falha ao enviar a foto. Tente de novo.',
  invalid_mime_type: 'Formato de imagem não aceito.',
  file_too_large: 'A foto passa de 5 MB.',
  file_not_uploaded: 'Uma foto não terminou de enviar. Tente de novo.',
  file_already_registered: 'A mesma foto foi anexada duas vezes.',
  rate_limited: 'Muitas fotos enviadas. Aguarde alguns minutos e tente de novo.',
};

/** Alguns campos têm um texto mais específico. */
const BY_FIELD: Record<string, Record<string, string>> = {
  tutor_name: { required_field: 'Informe seu nome completo.' },
  tutor_phone: { required_field: 'Informe seu telefone (WhatsApp).' },
  emergency_contact_name: { required_field: 'Se preencher um, preencha os dois.' },
  emergency_contact_phone: { required_field: 'Se preencher um, preencha os dois.' },
};

// Cão completo (08/12): escolhas e datas sem resposta dizem o que falta.
const CHOICES = ['dog_sex', 'dog_is_neutered', 'dog_size', 'dog_energy_level', 'dog_previously_boarded', 'dog_separation_anxiety',
  'dog_uses_repellent_collar', 'diet_type', 'diet_allows_treats'];
const DATES = ['dog_birth_date', 'dog_flea_tick_last_dose', 'dog_last_deworming'];
for (const field of CHOICES) BY_FIELD[field] = { required_field: 'Escolha uma opção.' };
for (const field of DATES) BY_FIELD[field] = { required_field: 'Informe a data.' };
BY_FIELD.veterinarian_phone = { required_field: 'Informe o telefone do veterinário.' };

/** `max`: o limite de caracteres (vem da issue do Zod), para dizer quanto cabe. */
export function messageFor(code: string, hint: string, max?: number): string {
  const field = hint.replace(/^dogs\[\d+\]\./, '');
  if (code === 'field_too_long' && field === 'dogs') return 'Cadastre no máximo 10 cães.';
  if (code === 'field_too_long' && max) return `Texto muito longo. Use até ${max} caracteres.`;
  return BY_FIELD[field]?.[code] ?? MESSAGES[code] ?? 'Confira este campo.';
}
