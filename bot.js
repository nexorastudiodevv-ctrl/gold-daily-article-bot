const { hour, minute, formatted } = parseDailyPublishTime(CONFIG.DAILY_PUBLISH_TIME);
  const zoned = getZonedDateAndTimeParts(new Date());
  const isTargetTime =
    zoned.hour > hour || (zoned.hour === hour && zoned.minute >= minute);

  if (isTargetTime && lastScheduledPublishDateKey !== zoned.dateKey && !isPublishing) {
    lastScheduledPublishDateKey = zoned.dateKey;
    console.log(`⏰ موعد النشر اليومي (${formatted} | ${CONFIG.TIMEZONE}) - جاري النشر ليوم ${zoned.dateKey}...`);
    await executeGoldPublish({ requesterChatId: null, isManualRequest: false });
  }
}

function startDailyScheduler() {
  const { hour, minute, formatted } = parseDailyPublishTime(CONFIG.DAILY_PUBLISH_TIME);
  const initial = getZonedDateAndTimeParts(new Date());
  const alreadyPassedToday =
    initial.hour > hour || (initial.hour === hour && initial.minute >= minute);

  if (alreadyPassedToday) {
    lastScheduledPublishDateKey = initial.dateKey;
  }

  console.log(`🗓️ الجدولة اليومية مفعّلة عند الساعة ${formatted} بتوقيت ${CONFIG.TIMEZONE}`);

  setInterval(() => {
    checkDailySchedule().catch((err) => {
      console.error('❌ خطأ في مؤقت النشر اليومي:', err.message);
    });
  }, 15000);
}

async function handleTelegramUpdate(update) {
  const msg = update?.message;
  if (!msg || typeof msg.text !== 'string') return;

  const chatId = msg.chat?.id;
  const text = msg.text.trim();
  if (!chatId) return;

  if (text === '/start') {
    const { formatted } = parseDailyPublishTime(CONFIG.DAILY_PUBLISH_TIME);
    await sendBotReply(
      chatId,
      `مرحباً بك 👋\nالنشر التلقائي مضبوط يومياً الساعة <b>${formatted}</b> (${esc(CONFIG.TIMEZONE)})، واضغط على زر <b>"${START_BUTTON_TEXT}"</b> لإرسال المقال والصور إلى القناة فوراً.`,
      true
    );
    return;
  }

  if (text === START_BUTTON_TEXT || text === 'ابدأ') {
    await executeGoldPublish({ requesterChatId: chatId, isManualRequest: true });
  }
}

async function startPollingLoop() {
  let offset = 0;
  console.log('🤖 البوت يعمل الآن ويستمع لزر "ابدا" والمهام المجدولة...');

  while (true) {
    try {
      const url = `${telegramApiUrl('getUpdates')}?offset=${offset}&timeout=${CONFIG.POLL_TIMEOUT_SEC}`;
      const res = await fetchWithRetry(
        url,
        { method: 'GET' },
        1,
        (CONFIG.POLL_TIMEOUT_SEC + 10) * 1000
      );

      if (!res?.ok) {
        console.warn(`تعذر جلب تحديثات تليجرام: ${res ? await res.text() : 'خطأ اتصال'}`);
        await new Promise((r) => setTimeout(r, 2000));
        continue;
      }

      const data = await res.json();
      const updates = Array.isArray(data?.result) ? data.result : [];
      for (const upd of updates) {
        offset = Number(upd.update_id) + 1;
        await handleTelegramUpdate(upd);
      }
    } catch (err) {
      console.warn(`خطأ مؤقت في Polling: ${err.message}`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

async function main() {
  validateEnvironment();
  startDailyScheduler();
  await startPollingLoop();
}

if (require.main === module) {
  main().catch((err) => {
    console.error('❌ توقف التنفيذ بسبب خطأ:', err.message);
    process.exit(1);
  });
}

module.exports = {
  buildCoverSvg,
  buildPricesSvg,
  buildPointsSvg,
  buildOutlookSvg,
  buildSourcesSection,
  calculateGoldMetrics,
  defaultInsights,
  parseInsights,
  wrapText
};
