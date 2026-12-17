# Data residency and hosting: investigation (D-01, Q-01)

| | |
|---|---|
| **Status** | Investigation started 2026-12-17. **Open.** Not legal advice |
| **Decision** | D-01: **Open.** Blocks production use of customer data only. Does not block MVP development, the demonstration environment or the non-production demo host |
| **Owner** | Product owner, with Ethiopian legal counsel and the pilot customers |
| **Related** | [Ethiopia pilot requirements](ethiopia-pilot-requirements.md) Q-01 · [Roadmap proposal](../roadmap-proposal.md) §7 (D-01) · issue M8-01 · [ADR-0006](../decisions/ADR-0006-demonstration-data-and-repository-privacy.md) |

## 1. Why this matters now

The platform will store energy and production data for factories, and it will store user accounts (names, email addresses, login events). Account and access data is personal data. Where it is stored, and who may process it, decides the hosting design and the supplier choice. Changing either after go-live is expensive. So the question must be answered before production, but it does not need to be answered before the MVP is built.

## 2. What is confirmed and what is not

The sources below are secondary: a law-firm guide, a legal-data site, a policy tracker, a university thesis and news reports. **None of them quotes the official Negarit Gazette text.** The article numbers and conditions must be checked against the official text by counsel before anyone relies on them.

| Topic | What the sources say | Confidence | Source |
|---|---|---|---|
| Personal Data Protection Proclamation | Proclamation **No. 1321/2024** (one source gives 1324/2024, probably a typo). Adopted April 2024, in force 24 July 2024 | High for the name and dates. The number needs checking | [Digital Policy Alert](https://digitalpolicyalert.org/event/24916-implemented-personal-data-protection-proclamation-proclamation-no-13212024-including-data-transfer-regulation), [Strathmore CIPIT](https://cipit.strathmore.edu/?p=4868) |
| Data localisation | The regime is described as data sovereignty. Personal data collected in Ethiopia is to be stored domestically. One thesis reports that offshore processing and storage is prohibited for specified data sets | Medium. Stated by several secondary sources, not verified in the text | [Digital Policy Alert](https://digitalpolicyalert.org/change/12100-data-localisation-requirements-in-personal-data-protection-proclamation-proclamation-no-13212024), [AAU thesis](https://etd.aau.edu.et/bitstreams/803837ac-b59d-4b8d-b34a-ccc5eb066998/download), [TechHive](https://www.techhiveadvisory.africa/insights/review-of-ethiopias-data-protection-act) |
| Cross-border transfers | Transfers to countries without adequate protection are generally barred unless conditions are met. Sources differ on the conditions: one says authorisation from the Ethiopian Communications Authority (ECA), including consent; another says prior authorisation for sensitive data. The articles are cited differently (Art. 18–21 in one source) | **Low.** The sources disagree | [DLA Piper](https://www.dlapiperdataprotection.com/?c=ET&t=law), [Michalsons](https://www.michalsons.com/blog/the-ethiopian-data-protection-law/75488), [TechHive](https://www.techhiveadvisory.africa/insights/review-of-ethiopias-data-protection-act) |
| Scope | Applies to controllers and processors established in Ethiopia, whether processing takes place inside or outside the country. Whether a foreign platform processing Ethiopian personal data is also in scope is not stated | Medium | [Mondaq guide](https://www.mondaq.com/privacy-protection/1766200/ethiopian-personal-data-protection-law-proclamation-13212024-business-compliance-guide) |
| Regulator | The ECA is named as the regulator. It maintains a register of data processors, investigates complaints and imposes sanctions | Medium | [Digital Policy Alert](https://digitalpolicyalert.org/change/12100) |
| Telecom consumer directive | ECA Directive No. 832/2021 is reported to require consumer data to be processed in servers or data centres inside Ethiopia, with transfers only by court order or explicit consent. **Applies to telecom operators, not to this platform.** It is relevant only as a sign of direction | Medium for the content. Scope to this platform: not applicable on its face | [Digital Policy Alert](https://digitalpolicyalert.org/event/25721-implemented-eca-telecommunications-consumer-rights-and-protection-directive-no-8322021-including-data-localisation-requirement) |
| Banking directive | A National Bank of Ethiopia directive is reported to require banks to store and process customer data in Ethiopia. One source describes a new directive as a draft and does not confirm it was finalised. **Applies to banks.** Relevant only if a pilot customer or a payment integration is a bank | Low (status unconfirmed) | [Ethiopian Business Review](https://ethiopianbusinessreview.net/?p=15822) |
| Retention and deletion | The Proclamation is reported to require secure deletion or anonymisation once the purpose has ended and no legal retention duty applies. The Electronic Transactions Proclamation No. 1205/2020 has data-protection provisions for e-commerce, but its retention periods were not found, and the sources do not say how the two laws relate | Low | [Digital Policy Alert](https://digitalpolicyalert.org/change/13289-data-protection-regulation-in-electronic-transactions-proclamation-no-12052020), [Reporter Ethiopia](https://www.thereporterethiopia.com/25605/) |
| Standalone cloud hosting directive | Not found in these searches | — | — |

**Not yet searched:** tax and commercial record-keeping duties (the pilot customers' own obligations as controllers), breach-notification duties, and whether the Proclamation has implementing regulations that set the transfer conditions. These are the next research steps.

## 3. Working assumptions for design (until counsel confirms)

These assumptions keep the design safe under the strictest reading. They are not legal conclusions.

1. **Production customer data and user account data are stored in Ethiopia.** This includes backups and replicas, and it means the primary database and the backup target are both in-country.
2. **No personal data is sent to a foreign service without a documented legal basis.** This applies to email delivery (D-19), error tracking, analytics, logs and any AI service. Logs should carry identifiers, not names or email addresses (ADR-0004).
3. **Demonstration and non-production environments hold only fictional data** (ADR-0006). They may be hosted outside Ethiopia, because no personal data is present, but that must stay true, and M2-01 and the demo reset must enforce it.
4. **The hosting choice must be recorded against this investigation** before the first customer record is entered into production.
5. **The application does not depend on a specific hosting provider.** Docker Compose and PostgreSQL are used so that the database can be moved in-country without a rewrite.

## 4. Questions for counsel

1. Which instrument governs each data category: the Proclamation, its regulations, the Electronic Transactions Proclamation, sector directives?
2. Is a platform hosted outside Ethiopia, but operated for Ethiopian customers, a "processor established in Ethiopia" or subject to localisation? What if the platform operator is established outside Ethiopia?
3. What exact conditions apply to a cross-border transfer: adequacy, authorisation by the ECA, consent, or contract? Is an ECA authorisation needed in advance, and how long does it take?
4. Do the localisation duties cover backups, replicas, support access from abroad, and remote administration?
5. Must the platform register as a data processor, or must the customer register as a controller? Who holds each duty?
6. What retention periods apply to energy and production data, and to access logs?
7. What breach-notification duties apply, to whom and within what time?

## 5. Questions for the pilot customers

1. Do you already have a data-hosting policy or a supplier requirement (for example, in-country hosting)?
2. Which data would you consider personal data, and which would you consider confidential business data?
3. Who in your organisation would be the controller of user account data?
4. Do you use a group head office outside Ethiopia that needs access to the data? If so, from which countries?
5. Do you have an existing ECA or NBE registration, or any other regulator who has set requirements?

## 6. Options to evaluate (no choice made)

| Option | Residency | Points to check |
|---|---|---|
| A. In-country cloud or data-centre hosting in Ethiopia | Ethiopia | Availability of providers, certifications, backup location, costs in ETB |
| B. Hosting in a foreign region, with a legal basis and conditions met | Outside Ethiopia | Counsel's answer on transfers, whether an authorisation is needed, contract terms |
| C. On-premises or customer-site deployment | Customer's choice | Operating burden on the customer, backups, updates |

The demonstration host (M8-03) may be chosen now, because it holds fictional data only.

## 7. Decision needed and next steps

- **Before production (not before the MVP):** record the hosting choice and its legal basis in an ADR, with counsel's written input.
- **Now:** send section 4 to counsel and section 5 to the pilot customers. Locate the official Negarit Gazette texts of Proclamation 1321/2024 and 1205/2020, and check the sources above against them.
- **Gate for production (M8-01):** no customer data is entered into a production environment until D-01 is recorded as decided.

## 8. Sources

Secondary sources, checked on 2026-12-17. None is the official text.

- [Digital Policy Alert: Personal Data Protection Proclamation implemented, including data transfer regulation](https://digitalpolicyalert.org/event/24916-implemented-personal-data-protection-proclamation-proclamation-no-13212024-including-data-transfer-regulation)
- [Digital Policy Alert: data localisation requirements in the Personal Data Protection Proclamation](https://digitalpolicyalert.org/change/12100-data-localisation-requirements-in-personal-data-protection-proclamation-proclamation-no-13212024)
- [Strathmore CIPIT: Ethiopia's Personal Data Protection Proclamation of 2024 and its Budding Digital Identity Regime](https://cipit.strathmore.edu/?p=4868)
- [Mondaq: Ethiopian Personal Data Protection Law, Proclamation 1321/2024, business compliance guide](https://www.mondaq.com/privacy-protection/1766200/ethiopian-personal-data-protection-law-proclamation-13212024-business-compliance-guide)
- [DLA Piper Data Protection Laws: Ethiopia](https://www.dlapiperdataprotection.com/?c=ET&t=law)
- [Michalsons: The Ethiopian data protection law](https://www.michalsons.com/blog/the-ethiopian-data-protection-law/75488)
- [TechHive Advisory: Review of Ethiopia's data protection act](https://www.techhiveadvisory.africa/insights/review-of-ethiopias-data-protection-act)
- [Digital Policy Alert: ECA Telecommunications Consumer Rights Directive No. 832/2021, data localisation](https://digitalpolicyalert.org/event/25721-implemented-eca-telecommunications-consumer-rights-and-protection-directive-no-8322021-including-data-localisation-requirement)
- [Ethiopian Business Review: new NBE directive for banks](https://ethiopianbusinessreview.net/?p=15822)
- [Digital Policy Alert: Electronic Transactions Proclamation No. 1205/2020, data protection regulation](https://digitalpolicyalert.org/change/13289-data-protection-regulation-in-electronic-transactions-proclamation-no-12052020)
- [The Reporter Ethiopia: data protection bill and the regional states](https://www.thereporterethiopia.com/25605/)
- [Addis Ababa University thesis on Ethiopia's personal data protection regime (2024)](https://etd.aau.edu.et/bitstreams/803837ac-b59d-4b8d-b34a-ccc5eb066998/download)
