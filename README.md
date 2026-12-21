# Aconchego · site do tutor

Formulário de cadastro do tutor, aberto só por um link do hotel: o de convite, um por pessoa (`/cadastro?c={code}`, D72), ou o público, que serve para todos (`/cadastro?p={code}`). Fala com o Supabase pelas Edge Functions (`registration-invite`, `public-link`, `r2-upload-url`, `submit-registration`), só com a **chave pública**. O tutor não tem login e não lê nenhuma tabela (RN07).

Os contratos (campos, erros e fixtures) ficam no repo [`Acaochego/aconchego-ios`](https://github.com/Acaochego/aconchego-ios), em `docs/contracts/`. Ele é a fonte da verdade: mudança de contrato é PR lá e depois uma nova cópia aqui.

## Rodar

```bash
npm install
npm run dev        # http://localhost:5173/cadastro?c=demo-aberto
npm test           # testes (inclui o schema contra as fixtures)
npm run typecheck
npm run build      # gera dist/ (deploy na VPS: WEB08)
```

Sem `.env.local`, o site roda em **modo demonstração** (sem rede). Links de exemplo: `?c=demo-aberto`, `?c=demo-usado`, `?c=demo-expirado`, `?c=demo-cancelado` e os códigos de `fixtures/registration/invites.json`. Link público: `?p=demo-publico`, `?p=demo-pausado` e `?p=demo-limite`.

Para falar com o Supabase, copie `.env.example` para `.env.local` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_…`). **O build falha com secret key** (`sb_secret_…`) ou chave JWT antiga.

`VITE_HOTEL_WHATSAPP` (opcional, público): o WhatsApp do hotel, só dígitos com 55 e DDD. Com ele, as telas do link, a confirmação e a `/privacidade` mostram o botão "Falar com o hotel pelo WhatsApp"; sem ele, só o texto.

## Privacidade (`/privacidade`)

O texto fica em `src/features/privacy/privacyText.ts`. Enquanto `PRIVACY_REVIEWED` for `false`, a página mostra "Rascunho · aguardando a revisão do hotel". Quando a Duda aprovar, troque para `true` (e a data em `PRIVACY_UPDATED_AT`). O formulário abre a política em outra aba, então o rascunho não se perde. A mesma página é a política de privacidade do app da equipe na App Store (APP15, seção "O app da equipe"): a URL vai no App Store Connect.

## Rascunho do formulário

O que o tutor digita fica no `sessionStorage` **desta aba** (por link de convite): recarregar a página ou o celular descarregar a aba não perde nada. Some ao fechar a aba e é apagado no envio. **Fechar o Safari ou abrir o link de novo pelo WhatsApp começa um rascunho vazio**: o navegador trata como uma aba nova. É de propósito (04/12, WEB07): os dados do tutor (CPF, endereço) não ficam guardados no celular depois que ele sai do site. Das fotos, guarda só a chave no R2 das que já subiram, nunca o arquivo. A etapa vai para o histórico do navegador, então o "voltar" do celular volta uma etapa, e sair da página com dado preenchido pede confirmação.

## Link público

Abrir o link só confere o estado (`public-link`, `check`): pausado, limite do dia ou inválido têm tela própria. O cadastro começa no servidor quando o tutor sai da 1ª etapa (`start`), que devolve um convite de 24 h; dali em diante, fotos e envio são iguais aos do link de convite. O código desse convite fica no `sessionStorage` da aba, então recarregar a página volta para o mesmo cadastro, mesmo com o link pausado. Se o convite vence no meio, o site começa outro e mantém o texto; só as fotos precisam subir de novo.

Depois do envio, o `localStorage` guarda por 30 dias **só o nome dos cães e a data**, para o aviso "Cadastro já enviado" naquele aparelho. O site nunca diz se um telefone ou CPF já é de um cliente.

## Fotos (WEB06)

Opcionais, por cão: até 1 foto do cão e até 5 do cartão de vacina. Cada uma sobe assim que é escolhida: o site reduz (lado maior até 1600 px, JPEG 0,8), pede o link assinado à função `r2-upload-url` e faz o `PUT` direto no R2. O formulário só é enviado quando todas subiram. HEIC que o navegador não consegue abrir vai como HEIC, se couber em 5 MB.

O `PUT` sai do navegador, então o bucket precisa de **CORS** para o domínio do site: o `aconchego-dev-files` aceita `http://localhost:5173`; o de prod é configurado na WEB08 (`docs/storage-r2.md` › CORS, no repo do app).

## Publicar (WEB08)

O site é uma página só: o servidor precisa devolver o `index.html` para qualquer caminho, senão o link `/cadastro?c=…` (que o tutor abre pelo WhatsApp) dá 404.

### Na Vercel

O `vercel.json` já faz isso (`rewrites`) e põe os cabeçalhos de segurança. Ao importar o repo:

1. Framework: Vite (já vem do `vercel.json`). Build `npm run build`, saída `dist`.
2. **Environment Variables**, no ambiente **Production**:
   - `VITE_SUPABASE_URL`: a URL do projeto `aconchego-prod`;
   - `VITE_SUPABASE_PUBLISHABLE_KEY`: a publishable key do prod (`sb_publishable_…`, nunca a secret);
   - `VITE_HOTEL_WHATSAPP`: o WhatsApp do hotel, só dígitos com 55 e DDD.

   Sem as duas primeiras, o deploy de produção **falha** de propósito, em vez de publicar o modo demonstração. Os previews sem variáveis rodam em demonstração.
3. Com o domínio no ar, em outros lugares:
   - CORS do bucket `aconchego-prod-files` (`docs/storage-r2.md` › CORS, no repo do app);
   - `REGISTRATION_SITE_URL` no `config/Prod.xcconfig` do app, para os links de convite;
   - a URL de privacidade (`/privacidade`) e a de suporte no App Store Connect.

Hoje o site está em **https://aconchego-site.vercel.app** (projeto na conta Vercel do Gustavo). Cada merge na `main` publica sozinho; os PRs ganham um preview, em modo demonstração.

**Voltar para a versão anterior** (se um deploy quebrar o formulário):

1. Na Vercel, abra o projeto → **Deployments**.
2. No deploy anterior que funcionava (marcado **Ready**), clique em **⋯ → Instant Rollback** (ou **Promote to Production**). O domínio passa a servir aquela versão na hora, sem novo build.
3. Corrija o problema num PR. Depois de um rollback, a Vercel **não publica sozinha** os próximos merges até alguém promover um deploy novo: no deploy do PR corrigido, use **Promote to Production**.

Mudou uma variável (`VITE_…`)? Ela só entra no site num build novo: **Deployments → ⋯ → Redeploy** no deploy mais recente.

### Numa VPS (nginx)

```nginx
location / {
  try_files $uri /index.html;
}
```

Conferir abrindo um link de convite pelo WhatsApp no celular, não só no navegador do computador.

## Estrutura

| Pasta | O que tem | Regra |
|---|---|---|
| `src/domain/` | tipos do formulário (camelCase) | sem React, sem rede |
| `src/validation/` | telefone, CPF e datas (mesmos algoritmos do banco) e o schema Zod do payload | sem React, sem rede |
| `src/adapters/` | `RegistrationApi` (interface), `mock.ts` (demonstração) e `supabase/` (as funções; DTOs só aqui) | as telas nunca chamam `fetch` nem veem DTO |
| `src/features/` | link de convite e formulário | usam só `RegistrationApi` |
| `src/ui/` | tokens do Figma e componentes | |
| `fixtures/registration/` | **cópia idêntica** das fixtures do contrato, da branch `main` do `aconchego-ios` | não editar à mão |

## Atualizar as fixtures

Rode quando o contrato mudar no `aconchego-ios` (por exemplo, depois do merge de um PR de banco):

```bash
ACONCHEGO_IOS_DIR=/caminho/para/aconchego-ios npm run sync-fixtures
```

Sem a variável, o script procura em `../aconchego-ios`. A origem (commit) fica em `fixtures/SOURCE.txt`.
