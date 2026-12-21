// Texto da /privacidade (W07). Fica num lugar só para a Duda revisar e para o app (APP15)
// apontar para a mesma página. Precisa dizer (WEB04, LGPD): onde os dados ficam (fotos
// fora do Brasil), por quanto tempo e como pedir a exclusão.

/** Vira true quando a Duda aprovar o texto. Até lá, a página mostra que é rascunho. */
export const PRIVACY_REVIEWED = false;

export const PRIVACY_UPDATED_AT = '03/12/2026';

export const PRIVACY_SECTIONS: ReadonlyArray<{ title: string; paragraphs: readonly string[] }> = [
  {
    title: 'Quem cuida dos seus dados',
    paragraphs: [
      'O Aconchego Pet Hotel é o responsável (controlador) pelos dados do cadastro. A equipe que desenvolveu o sistema trata os dados em nome do hotel (operadora), só para manter o sistema funcionando.',
    ],
  },
  {
    title: 'O que coletamos',
    paragraphs: [
      'Seus dados de contato (nome, telefone e, se quiser, CPF, endereço e contato de emergência) e os dados dos seus cães: identificação, saúde, alimentação, comportamento e fotos opcionais (do cão e do cartão de vacina).',
      'Se você enviar o cadastro pelo link público do hotel, o seu aparelho guarda por 30 dias o nome dos cães e a data do envio, só para avisar que você já se cadastrou.',
      'Usamos esses dados só para atender os seus cães no hotel e na creche e para falar com você.',
    ],
  },
  {
    title: 'Onde ficam',
    paragraphs: [
      'Os dados escritos ficam num banco de dados no Brasil (São Paulo).',
      'As fotos ficam num serviço de armazenamento fora do Brasil, no leste da América do Norte (Cloudflare R2). Isso é uma transferência internacional de dados. Só a equipe do hotel vê as fotos, por links temporários.',
    ],
  },
  {
    title: 'Por quanto tempo',
    paragraphs: [
      'Fotos de um formulário que não chegou a ser enviado são apagadas depois que o link expira ou é cancelado.',
      'Num cadastro recusado, os dados e as fotos são apagados no momento da recusa.',
      'Num cadastro aprovado, os dados e as fotos passam para a ficha do cão e ficam guardados enquanto você for cliente, ou até você pedir a exclusão.',
    ],
  },
  {
    title: 'O app da equipe',
    paragraphs: [
      'O app Acãochego, na App Store, é usado só pela equipe do hotel. Não tem cadastro aberto: cada conta é criada pelo hotel.',
      'Da equipe, o app guarda o nome, o e-mail de acesso e a função (administração ou equipe). Pelo app, a equipe consulta e atualiza os dados dos tutores e dos cães descritos acima, inclusive as fotos.',
      'O app não tem anúncios, não rastreia quem o usa e não compartilha dados com terceiros.',
    ],
  },
  {
    title: 'Como pedir a exclusão',
    paragraphs: [
      'Peça ao Aconchego Pet Hotel pelo WhatsApp. A equipe apaga os seus dados e os dos seus cães, e as cópias de segurança expiram em até 30 dias.',
      'Quem é da equipe pede ao hotel para apagar a própria conta do app.',
    ],
  },
];
