# whatsapp-templates-as-code

Exemplo mínimo de **template as code** para WhatsApp: os templates da Cloud API ficam versionados em um repositório Git e são sincronizados com a Graph API por um script, em vez de serem criados manualmente no painel do WhatsApp Manager.

Acompanha o artigo [Governança de templates em times grandes](https://joaovictorsouza.dev/blog/governanca-templates-times-grandes).

## Por que

Em times grandes, criar templates de WhatsApp direto no painel vira um problema rápido:

- **Sem histórico.** Ninguém sabe quem mudou o texto de um template, quando, ou por quê.
- **Sem revisão.** Uma mudança de copy vai para produção sem code review nem aprovação.
- **Sem ambientes.** O que está no painel é o que está em produção. Não há staging confiável.
- **Conflito de nomes.** Dois times criam `confirmacao`, `confirmacao2`, `confirmacao_final` e ninguém entende mais nada.

Tratar templates como código resolve isso: cada template é um arquivo JSON no repositório, passa por pull request, tem histórico no Git e é publicado por um pipeline. O painel deixa de ser a fonte da verdade. O repositório passa a ser.

## Convenção de nomes

Todo template segue o padrão:

```
time_jornada_idioma_versao
```

| Parte     | Descrição                                   | Exemplo     |
| --------- | ------------------------------------------- | ----------- |
| `time`    | Time ou domínio dono do template            | `support`   |
| `jornada` | Jornada ou evento que dispara o envio       | `order_update` |
| `idioma`  | Código de idioma curto                      | `pt`        |
| `versao`  | Versão incremental, sempre prefixada por `v`| `v1`        |

Exemplos válidos:

- `support_order_update_pt_v1`
- `marketing_promo_pt_v1`

A jornada pode ter mais de uma palavra (`order_update`), mas o nome sempre termina em `idioma_vN`. A regex usada na validação é:

```
^[a-z0-9]+_[a-z0-9_]+_[a-z]{2,5}_v\d+$
```

O nome dentro do arquivo JSON (`name`) deve ser idêntico ao nome do arquivo (sem a extensão `.json`).

## Estrutura dos templates

Cada arquivo em `templates/*.json` segue o formato esperado pela Graph API ao criar um template:

```json
{
  "name": "support_order_update_pt_v1",
  "language": "pt_BR",
  "category": "UTILITY",
  "components": [
    { "type": "HEADER", "format": "TEXT", "text": "..." },
    { "type": "BODY", "text": "..." },
    { "type": "FOOTER", "text": "..." },
    { "type": "BUTTONS", "buttons": [ ... ] }
  ]
}
```

Categorias permitidas: `UTILITY`, `MARKETING`, `AUTHENTICATION`.

## Sync

O `npm run sync` lê todos os templates e, para cada um, faz `POST` para:

```
https://graph.facebook.com/v21.0/{WABA_ID}/message_templates
```

com o header `Authorization: Bearer {WHATSAPP_TOKEN}`. A própria Graph API cria o template ou retorna erro se já existir com o mesmo nome e idioma. Por isso a versão (`v1`, `v2`, ...) faz parte do nome: uma mudança de conteúdo aprovada vira um novo template versionado, não uma sobrescrita silenciosa.

Se faltar `WABA_ID` ou `WHATSAPP_TOKEN`, o script roda em **dry-run**: ele apenas imprime o que enviaria, sem chamar a API. Útil para revisar o payload em pull request.

## Como rodar

Pré-requisitos: Node.js 18 ou superior (usa `fetch` nativo).

```bash
# 1. Instalar dependências (apenas ajv, para validação)
npm install

# 2. Validar nomes e estrutura dos templates
npm run validate

# 3. Configurar credenciais (opcional para dry-run)
cp .env.example .env
# edite .env com WABA_ID e WHATSAPP_TOKEN

# 4. Sincronizar com a Graph API
npm run sync
```

Sem `.env` preenchido, o `sync` roda em dry-run e mostra exatamente o que seria enviado.

## Nota do artigo

Este repositório é um exemplo mínimo para o artigo [Governança de templates em times grandes](https://joaovictorsouza.dev/blog/governanca-templates-times-grandes). O objetivo é mostrar o princípio (template as code, convenção de nomes, sync por pipeline), não um sistema pronto para produção. Em um cenário real você adicionaria: aprovação por ambiente, rollback, observabilidade do status de aprovação do Meta e testes de renderização das variáveis.
