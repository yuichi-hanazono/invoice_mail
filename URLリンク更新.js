(function() {
  'use strict';
//test
  
  // 一覧画面に「URL文字化」ボタンを追加し、クリックでURLリンク（リッチ）を書き込む
  kintone.events.on('app.record.index.show', function() {
    if (document.getElementById('url-stringify-button')) return;

    const btn = document.createElement('button');
    btn.id = 'url-stringify-button';
    btn.textContent = 'URLリンク生成';
    btn.style = 'margin:10px; padding:6px 12px;';

    btn.onclick = async function() {
      if (!confirm('表示中のレコードの「URLリンク」を更新します。よろしいですか？')) return;

      const appId = kintone.app.getId();
      const getUrl = kintone.api.url('/k/v1/records', true);
      const putUrl = kintone.api.url('/k/v1/records', true);
      const query = kintone.app.getQueryCondition() || '';

      // 「請求書発行年月」を「YYYY年MM月」に整形（YYYY-MM / YYYY-MM-DD に対応）
      const formatYM = (raw) => {
        if (!raw) return '';
        const s = String(raw).trim();
        const m = s.match(/^(\d{4})-(\d{2})/); // 先頭が YYYY-MM
        if (m) return `${m[1]}年${m[2]}月`;
        return s; // それ以外はそのまま
      };

      try {
        // 全件取得（100件ずつ）
        let all = [];
        let offset = 0;
        const limit = 100;
        while (true) {
          const resp = await kintone.api(getUrl, 'GET', {
            app: appId,
            query: `${query} limit ${limit} offset ${offset}`,
            fields: ['$id', '請求書PDFURL', '請求書発行年月', 'URLリンク']
          });
          all = all.concat(resp.records);
          if (resp.records.length < limit) break;
          offset += limit;
        }

        // 差分だけ更新
        const updates = [];
        for (const r of all) {
          const id = r.$id.value;
          const pdfUrl = (r['請求書PDFURL'] && r['請求書PDFURL'].value) ? r['請求書PDFURL'].value.trim() : '';
          const ymRaw = (r['請求書発行年月'] && r['請求書発行年月'].value) ? r['請求書発行年月'].value : '';
          const ymText = formatYM(ymRaw);

          // 要件：<div><a href="' + 請求書PDFURL + '">請求書発行年月 + "請求書PDF"</a></div>
          const newHtml = pdfUrl
            ? `<div><a href="${pdfUrl}" target="_blank" rel="noopener noreferrer">${ymText}請求書PDF</a></div>`
            : ''; // URL空ならクリア

          const current = (r['URLリンク'] && r['URLリンク'].value) ? r['URLリンク'].value : '';
          if (current !== newHtml) {
            updates.push({ id, record: { 'URLリンク': { value: newHtml } } });
          }
        }

        if (updates.length === 0) {
          alert('更新対象はありません（すでに最新です）。');
          return;
        }

        // 100件ずつPUT
        for (let i = 0; i < updates.length; i += 100) {
          await kintone.api(putUrl, 'PUT', { app: appId, records: updates.slice(i, i + 100) });
        }

        alert(`更新完了：${updates.length}件を更新しました。`);
        location.reload();
      } catch (e) {
        console.error(e);
        alert('エラーが発生しました：' + (e.message || JSON.stringify(e)));
      }
    };

    kintone.app.getHeaderMenuSpaceElement().appendChild(btn);
  });
})();

