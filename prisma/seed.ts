import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { computeActStatus, ACT_STATUS_VALUES, type ActStatus } from "../lib/acts";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

// --- date helpers: everything is RELATIVE to "now" so status buckets stay valid ---
const now = new Date();
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000);
const plusDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);

type Svc =
  | "DEVELOPMENT"
  | "SEO"
  | "ADS"
  | "SUPPORT"
  | "DESIGN"
  | "CONTENT"
  | "OTHER";
type Src = "MANUAL" | "BANK_STATEMENT" | "CRM" | "ACCOUNTING";

type ActKind = "closed" | "awaiting" | "notsent";

function actData(paidAt: Date, kind: ActKind, actNumber?: string) {
  if (kind === "closed") {
    return {
      actNumber: actNumber ?? null,
      isSent: true,
      sentAt: plusDays(paidAt, 2),
      isSigned: true,
      signedAt: plusDays(paidAt, 5),
    };
  }
  if (kind === "awaiting") {
    return {
      actNumber: actNumber ?? null,
      isSent: true,
      sentAt: plusDays(paidAt, 2),
      isSigned: false,
      signedAt: null,
    };
  }
  return {
    actNumber: actNumber ?? null,
    isSent: false,
    sentAt: null,
    isSigned: false,
    signedAt: null,
  };
}

interface PaymentSpec {
  clientId: string;
  projectId?: string | null;
  stageId?: string | null;
  amount: string;
  purpose: string;
  serviceType: Svc;
  daysAgoPaid: number;
  act: ActKind;
  actNumber?: string;
  source?: Src;
  statementDate?: Date | null;
  comment?: string;
}

async function main() {
  // Reset (FK-safe order)
  await prisma.act.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.stage.deleteMany();
  await prisma.project.deleteMany();
  await prisma.client.deleteMany();

  // --- Clients (INN: 10 digits for OOO/AO, 12 for IP; KPP for legal entities) ---
  const kofe = await prisma.client.create({
    data: { name: "Северный Кофе", legalName: "ООО «Северный Кофе»", inn: "7701234567", kpp: "770101001", legalForm: "OOO" },
  });
  const smirnova = await prisma.client.create({
    data: { name: "Смирнова А.В.", legalName: "ИП Смирнова Анна Викторовна", inn: "771234567890", legalForm: "IP" },
  });
  const technoline = await prisma.client.create({
    data: { name: "ТехноЛайн", legalName: "ООО «ТехноЛайн»", inn: "7712345678", kpp: "771201001", legalForm: "OOO" },
  });
  const mebel = await prisma.client.create({
    data: { name: "Мебель Групп", legalName: "АО «Мебель Групп»", inn: "7723456789", kpp: "772301001", legalForm: "AO" },
  });
  const greenfarm = await prisma.client.create({
    data: { name: "ГринФарм", legalName: "ООО «ГринФарм»", inn: "7734567890", kpp: "773401001", legalForm: "OOO" },
  });
  const kuznetsov = await prisma.client.create({
    data: { name: "Кузнецов Д.С.", legalName: "ИП Кузнецов Дмитрий Сергеевич", inn: "770987654321", legalForm: "IP" },
  });

  // --- Projects ---
  const pRedesign = await prisma.project.create({
    data: { name: "Редизайн сайта", ourEntity: "ООО «Диджитал Студия»", clientId: kofe.id },
  });
  const pAds = await prisma.project.create({
    data: { name: "Контекстная реклама", ourEntity: "ООО «Диджитал Студия»", clientId: kofe.id },
  });
  const pLanding = await prisma.project.create({
    data: { name: "Лендинг под акцию", clientId: smirnova.id },
  });
  const pSeo = await prisma.project.create({
    data: { name: "SEO-продвижение", ourEntity: "ИП Иванов И.И.", clientId: technoline.id },
  });
  const pSupport = await prisma.project.create({
    data: { name: "Поддержка и сопровождение", clientId: technoline.id },
  });
  const pBrand = await prisma.project.create({
    data: { name: "Брендинг и дизайн", ourEntity: "ООО «Диджитал Студия»", clientId: mebel.id },
  });
  const pContent = await prisma.project.create({
    data: { name: "Контент-маркетинг", clientId: greenfarm.id },
  });

  // --- Stages ---
  const mkStage = (projectId: string, name: string, serviceType: Svc, plannedAmount: string, sortOrder: number) =>
    prisma.stage.create({ data: { projectId, name, serviceType, plannedAmount, sortOrder } });

  const sDesign = await mkStage(pRedesign.id, "Дизайн макетов", "DESIGN", "80000.00", 1);
  const sDev = await mkStage(pRedesign.id, "Разработка", "DEVELOPMENT", "150000.00", 2);
  const sRedesignContent = await mkStage(pRedesign.id, "Наполнение контентом", "CONTENT", "40000.00", 3);

  const sAdsSetup = await mkStage(pAds.id, "Настройка рекламы", "ADS", "30000.00", 1);
  const sAdsRun = await mkStage(pAds.id, "Ведение, месяц 1", "ADS", "25000.00", 2);

  const sLandingDesign = await mkStage(pLanding.id, "Дизайн лендинга", "DESIGN", "35000.00", 1);
  const sLandingDev = await mkStage(pLanding.id, "Вёрстка и разработка", "DEVELOPMENT", "50000.00", 2);

  const sSeo1 = await mkStage(pSeo.id, "SEO — месяц 1", "SEO", "45000.00", 1);
  const sSeo2 = await mkStage(pSeo.id, "SEO — месяц 2", "SEO", "45000.00", 2);

  const sSupport = await mkStage(pSupport.id, "Ежемесячное сопровождение", "SUPPORT", "20000.00", 1);

  const sLogo = await mkStage(pBrand.id, "Логотип и фирменный стиль", "DESIGN", "120000.00", 1);
  const sBrandbook = await mkStage(pBrand.id, "Брендбук", "DESIGN", "90000.00", 2);

  const sTexts = await mkStage(pContent.id, "Тексты для сайта", "CONTENT", "30000.00", 1);
  const sSmm = await mkStage(pContent.id, "SMM, месяц 1", "CONTENT", "28000.00", 2);

  // --- Payments (cover every status bucket) ---
  const specs: PaymentSpec[] = [
    // CLOSED (sent + signed)
    { clientId: kofe.id, projectId: pRedesign.id, stageId: sDesign.id, amount: "80000.00", purpose: "Оплата по договору №12/Р за дизайн макетов, этап 1", serviceType: "DESIGN", daysAgoPaid: 95, act: "closed", actNumber: "А-0001", source: "BANK_STATEMENT", statementDate: daysAgo(94) },
    { clientId: kofe.id, projectId: pRedesign.id, stageId: sDev.id, amount: "150000.00", purpose: "Оплата по договору №12/Р за разработку сайта, этап 2", serviceType: "DEVELOPMENT", daysAgoPaid: 80, act: "closed", actNumber: "А-0002", comment: "Закрыто, акт подписан в офисе" },
    { clientId: technoline.id, projectId: pSeo.id, stageId: sSeo1.id, amount: "45000.00", purpose: "SEO-продвижение, месяц 1", serviceType: "SEO", daysAgoPaid: 70, act: "closed", actNumber: "А-0003" },
    { clientId: technoline.id, projectId: pSeo.id, stageId: sSeo2.id, amount: "45000.00", purpose: "SEO-продвижение, месяц 2", serviceType: "SEO", daysAgoPaid: 55, act: "closed", actNumber: "А-0004" },
    { clientId: mebel.id, projectId: pBrand.id, stageId: sLogo.id, amount: "120000.00", purpose: "Оплата за разработку логотипа и фирменного стиля", serviceType: "DESIGN", daysAgoPaid: 60, act: "closed", actNumber: "А-0005" },
    { clientId: kofe.id, projectId: pAds.id, stageId: sAdsSetup.id, amount: "30000.00", purpose: "Настройка контекстной рекламы", serviceType: "ADS", daysAgoPaid: 50, act: "closed", actNumber: "А-0006", source: "CRM" },
    { clientId: smirnova.id, projectId: pLanding.id, stageId: sLandingDesign.id, amount: "35000.00", purpose: "Дизайн лендинга под акцию", serviceType: "DESIGN", daysAgoPaid: 48, act: "closed", actNumber: "А-0007" },
    { clientId: greenfarm.id, projectId: pContent.id, stageId: sTexts.id, amount: "30000.00", purpose: "Тексты для сайта, пакет 1", serviceType: "CONTENT", daysAgoPaid: 44, act: "closed", actNumber: "А-0008" },
    { clientId: technoline.id, projectId: pSupport.id, stageId: sSupport.id, amount: "20000.00", purpose: "Ежемесячное сопровождение, апрель", serviceType: "SUPPORT", daysAgoPaid: 75, act: "closed", actNumber: "А-0009" },
    { clientId: technoline.id, projectId: pSupport.id, stageId: sSupport.id, amount: "20000.00", purpose: "Ежемесячное сопровождение, май", serviceType: "SUPPORT", daysAgoPaid: 45, act: "closed", actNumber: "А-0010" },

    // AWAITING_SIGNATURE (sent, not signed)
    { clientId: kofe.id, projectId: pRedesign.id, stageId: sRedesignContent.id, amount: "40000.00", purpose: "Наполнение сайта контентом, этап 3", serviceType: "CONTENT", daysAgoPaid: 30, act: "awaiting", actNumber: "А-0011", comment: "Акт отправлен, ждём подпись" },
    { clientId: mebel.id, projectId: pBrand.id, stageId: sBrandbook.id, amount: "90000.00", purpose: "Разработка брендбука", serviceType: "DESIGN", daysAgoPaid: 25, act: "awaiting", actNumber: "А-0012" },
    { clientId: kofe.id, projectId: pAds.id, stageId: sAdsRun.id, amount: "25000.00", purpose: "Ведение рекламной кампании, месяц 1", serviceType: "ADS", daysAgoPaid: 20, act: "awaiting", actNumber: "А-0013", source: "CRM" },
    { clientId: smirnova.id, projectId: pLanding.id, stageId: sLandingDev.id, amount: "50000.00", purpose: "Вёрстка и разработка лендинга", serviceType: "DEVELOPMENT", daysAgoPaid: 18, act: "awaiting", actNumber: "А-0014" },
    { clientId: greenfarm.id, projectId: pContent.id, stageId: sSmm.id, amount: "28000.00", purpose: "SMM-сопровождение, месяц 1", serviceType: "CONTENT", daysAgoPaid: 16, act: "awaiting", actNumber: "А-0015" },
    { clientId: technoline.id, projectId: pSupport.id, stageId: sSupport.id, amount: "20000.00", purpose: "Ежемесячное сопровождение, июнь", serviceType: "SUPPORT", daysAgoPaid: 14, act: "awaiting", actNumber: "А-0016" },

    // NOT_SENT (fresh, ≤10 days — safely under the threshold)
    { clientId: technoline.id, projectId: pSeo.id, stageId: sSeo2.id, amount: "45000.00", purpose: "SEO-продвижение, месяц 3", serviceType: "SEO", daysAgoPaid: 2, act: "notsent" },
    { clientId: kofe.id, projectId: pAds.id, stageId: sAdsRun.id, amount: "25000.00", purpose: "Ведение рекламной кампании, месяц 2", serviceType: "ADS", daysAgoPaid: 4, act: "notsent", source: "CRM" },
    { clientId: greenfarm.id, projectId: pContent.id, stageId: sTexts.id, amount: "30000.00", purpose: "Тексты для сайта, пакет 2", serviceType: "CONTENT", daysAgoPaid: 6, act: "notsent", comment: "Свежая оплата, готовим акт" },
    { clientId: technoline.id, projectId: pSupport.id, stageId: sSupport.id, amount: "20000.00", purpose: "Ежемесячное сопровождение, июль", serviceType: "SUPPORT", daysAgoPaid: 1, act: "notsent" },
    { clientId: mebel.id, projectId: pBrand.id, stageId: sBrandbook.id, amount: "15000.00", purpose: "Доработки брендбука по замечаниям", serviceType: "DESIGN", daysAgoPaid: 7, act: "notsent" },

    // NEEDS_ATTENTION rule A (not sent, > 10 days since payment)
    { clientId: smirnova.id, projectId: pLanding.id, stageId: sLandingDev.id, amount: "12000.00", purpose: "Дополнительный блок на лендинге", serviceType: "DEVELOPMENT", daysAgoPaid: 14, act: "notsent", comment: "Забыли выставить акт!" },
    { clientId: greenfarm.id, projectId: pContent.id, stageId: sSmm.id, amount: "28000.00", purpose: "SMM-сопровождение, месяц 2", serviceType: "CONTENT", daysAgoPaid: 22, act: "notsent" },
    { clientId: kofe.id, projectId: pRedesign.id, stageId: sRedesignContent.id, amount: "18000.00", purpose: "Доп. работы по контенту сайта", serviceType: "CONTENT", daysAgoPaid: 35, act: "notsent" },
    { clientId: technoline.id, projectId: pSeo.id, stageId: sSeo1.id, amount: "45000.00", purpose: "SEO-продвижение, разовая доработка", serviceType: "SEO", daysAgoPaid: 40, act: "notsent" },

    // NEEDS_ATTENTION rule B (unlinked payments — no project and/or no stage)
    { clientId: kuznetsov.id, projectId: null, stageId: null, amount: "60000.00", purpose: "Оплата по счёту №451 (назначение уточняется)", serviceType: "OTHER", daysAgoPaid: 8, act: "notsent", source: "BANK_STATEMENT", statementDate: daysAgo(7), comment: "Не привязано к проекту — разобраться" },
    { clientId: kuznetsov.id, projectId: null, stageId: null, amount: "35000.00", purpose: "Поступление от ИП Кузнецов, без договора", serviceType: "OTHER", daysAgoPaid: 3, act: "notsent", source: "BANK_STATEMENT", statementDate: daysAgo(2) },
    { clientId: kofe.id, projectId: pRedesign.id, stageId: null, amount: "22000.00", purpose: "Аванс по проекту, этап не определён", serviceType: "DEVELOPMENT", daysAgoPaid: 5, act: "notsent", comment: "Проект есть, этап не выбран" },
    { clientId: mebel.id, projectId: null, stageId: null, amount: "90000.00", purpose: "Предоплата, проект уточняется", serviceType: "DESIGN", daysAgoPaid: 12, act: "awaiting", actNumber: "А-0017", comment: "Акт ушёл, но оплата не привязана" },
    { clientId: greenfarm.id, projectId: null, stageId: null, amount: "5000.00", purpose: "Возврат/доплата, без привязки", serviceType: "OTHER", daysAgoPaid: 1, act: "closed", actNumber: "А-0018", comment: "Закрыто, но висит без проекта" },
  ];

  for (const s of specs) {
    const paidAt = daysAgo(s.daysAgoPaid);
    await prisma.payment.create({
      data: {
        paidAt,
        amount: s.amount,
        purpose: s.purpose,
        serviceType: s.serviceType,
        source: s.source ?? "MANUAL",
        statementDate: s.statementDate ?? null,
        managerComment: s.comment ?? null,
        client: { connect: { id: s.clientId } },
        project: s.projectId ? { connect: { id: s.projectId } } : undefined,
        stage: s.stageId ? { connect: { id: s.stageId } } : undefined,
        act: { create: actData(paidAt, s.act, s.actNumber) },
      },
    });
  }

  // --- Coverage summary (validates that all 4 statuses are present) ---
  const payments = await prisma.payment.findMany({ include: { act: true } });
  const dist: Record<ActStatus, number> = {
    NOT_SENT: 0,
    AWAITING_SIGNATURE: 0,
    CLOSED: 0,
    NEEDS_ATTENTION: 0,
  };
  for (const p of payments) {
    const status = computeActStatus(
      {
        paidAt: p.paidAt,
        projectId: p.projectId,
        stageId: p.stageId,
        isSent: p.act?.isSent ?? false,
        isSigned: p.act?.isSigned ?? false,
      },
      now
    );
    dist[status]++;
  }

  console.log(`Seed complete: ${payments.length} payments`);
  console.log("Status distribution:", dist);
  const missing = ACT_STATUS_VALUES.filter((s) => dist[s] === 0);
  if (missing.length > 0) {
    throw new Error(`Seed did not cover statuses: ${missing.join(", ")}`);
  }
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
