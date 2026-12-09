(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))n(e);new MutationObserver(e=>{for(let t of e)if(t.type===`childList`)for(let e of t.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&n(e)}).observe(document,{childList:!0,subtree:!0});function t(e){let t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t}function n(e){if(e.ep)return;e.ep=!0;let n=t(e);fetch(e.href,n)}})();var e=class{static calculate(e){if(e.some(e=>!Number.isSafeInteger(e.balanceKopecks)))throw Error(`Для расчёта взаиморасчётов нужны целые денежные балансы.`);if(e.reduce((e,t)=>e+t.balanceKopecks,0)!==0)throw Error(`Сумма балансов должна быть равна нулю. Проверьте расчёт расходов.`);let t=e.filter(e=>e.balanceKopecks<0).map(e=>({id:e.participant.id,remaining:-e.balanceKopecks})),n=e.filter(e=>e.balanceKopecks>0).map(e=>({id:e.participant.id,remaining:e.balanceKopecks})),r=[],i=0,a=0;for(;i<t.length&&a<n.length;){let e=t[i],o=n[a],s=Math.min(e.remaining,o.remaining);s>0&&r.push({fromParticipantId:e.id,toParticipantId:o.id,amountKopecks:s}),e.remaining-=s,o.remaining-=s,e.remaining===0&&(i+=1),o.remaining===0&&(a+=1)}return r}},t=class{id;title;amountKopecks;payerId;participantIds;createdAt;constructor(e){let t=e.id.trim(),n=e.title.trim(),r=e.payerId.trim();if(!t)throw Error(`У расхода должен быть идентификатор.`);if(!n)throw Error(`Укажите, на что потратили деньги.`);if(n.length>60)throw Error(`Описание расхода не должно быть длиннее 60 символов.`);if(!Number.isSafeInteger(e.amountKopecks)||e.amountKopecks<=0)throw Error(`Сумма расхода должна быть положительным числом.`);if(!r)throw Error(`Выберите, кто оплатил расход.`);let i=[...new Set(e.participantIds.map(e=>e.trim()).filter(Boolean))];if(i.length===0)throw Error(`Выберите хотя бы одного участника для разделения расхода.`);this.id=t,this.title=n,this.amountKopecks=e.amountKopecks,this.payerId=r,this.participantIds=Object.freeze(i),this.createdAt=e.createdAt||new Date().toISOString()}getShareFor(e){let t=this.participantIds.indexOf(e);return t===-1?0:Math.floor(this.amountKopecks/this.participantIds.length)+ +(t<this.amountKopecks%this.participantIds.length)}toData(){return{id:this.id,title:this.title,amountKopecks:this.amountKopecks,payerId:this.payerId,participantIds:[...this.participantIds],createdAt:this.createdAt}}},n=class{id;name;constructor(e,t){let n=e.trim(),r=t.trim();if(!n)throw Error(`У участника должен быть идентификатор.`);if(!r)throw Error(`Введите имя участника.`);if(r.length>30)throw Error(`Имя участника не должно быть длиннее 30 символов.`);this.id=n,this.name=r}get initial(){return this.name.charAt(0).toLocaleUpperCase(`ru-RU`)}};function r(){return typeof crypto<`u`&&`randomUUID`in crypto?crypto.randomUUID():`id-${Date.now()}-${Math.random().toString(16).slice(2)}`}var i=class e{participants;expenses;constructor(e=[],t=[]){this.participants=[...e],this.expenses=[...t],this.validateRelations()}getParticipants(){return[...this.participants]}getExpenses(){return[...this.expenses]}get participantCount(){return this.participants.length}get expenseCount(){return this.expenses.length}get totalSpentKopecks(){return this.expenses.reduce((e,t)=>e+t.amountKopecks,0)}addParticipant(e){let t=e.trim();if(this.participants.some(e=>e.name.toLocaleLowerCase(`ru-RU`)===t.toLocaleLowerCase(`ru-RU`)))throw Error(`Участник с таким именем уже есть в списке.`);let i=new n(r(),t);return this.participants=[...this.participants,i],i}removeParticipant(e){if(this.expenses.some(t=>t.payerId===e||t.participantIds.includes(e)))throw Error(`Нельзя удалить участника, который уже участвует в расходах. Сначала удалите связанные расходы.`);this.participants=this.participants.filter(t=>t.id!==e)}addExpense(e){let n=[...new Set(e.participantIds)],i=new t({id:r(),title:e.title,amountKopecks:e.amountKopecks,payerId:e.payerId,participantIds:n,createdAt:new Date().toISOString()}),a=new Set(this.participants.map(e=>e.id));if(!a.has(i.payerId))throw Error(`Плательщик должен быть добавлен в список участников.`);if(i.participantIds.some(e=>!a.has(e)))throw Error(`В расходе указан неизвестный участник.`);return this.expenses=[...this.expenses,i],i}removeExpense(e){this.expenses=this.expenses.filter(t=>t.id!==e)}getBalances(){return this.participants.map(e=>{let t=this.expenses.filter(t=>t.payerId===e.id).reduce((e,t)=>e+t.amountKopecks,0),n=this.expenses.reduce((t,n)=>t+n.getShareFor(e.id),0);return{participant:e,paidKopecks:t,shareKopecks:n,balanceKopecks:t-n}})}toSnapshot(){return{participants:this.participants.map(e=>({id:e.id,name:e.name})),expenses:this.expenses.map(e=>e.toData())}}static fromSnapshot(r){if(!r||typeof r!=`object`)throw Error(`Сохранённые данные имеют неверный формат.`);let i=r;if(!Array.isArray(i.participants)||!Array.isArray(i.expenses))throw Error(`В сохранённых данных не найдены списки участников или расходов.`);let a=i.participants.map(e=>{if(!e||typeof e.id!=`string`||typeof e.name!=`string`)throw Error(`Не удалось прочитать одного из участников.`);return new n(e.id,e.name)}),o=i.expenses.map(e=>{if(!e||typeof e.id!=`string`||typeof e.title!=`string`||typeof e.amountKopecks!=`number`||typeof e.payerId!=`string`||!Array.isArray(e.participantIds)||!e.participantIds.every(e=>typeof e==`string`)||typeof e.createdAt!=`string`)throw Error(`Не удалось прочитать один из расходов.`);return new t(e)});return new e(a,o)}validateRelations(){let e=this.participants.map(e=>e.id);if(new Set(e).size!==e.length)throw Error(`В списке участников обнаружены повторяющиеся идентификаторы.`);let t=this.participants.map(e=>e.name.toLocaleLowerCase(`ru-RU`));if(new Set(t).size!==t.length)throw Error(`В списке участников обнаружены повторяющиеся имена.`);let n=new Set(e),r=this.expenses.map(e=>e.id);if(new Set(r).size!==r.length)throw Error(`В списке расходов обнаружены повторяющиеся идентификаторы.`);for(let e of this.expenses){if(!n.has(e.payerId))throw Error(`В сохранённых расходах найден неизвестный плательщик.`);if(e.participantIds.some(e=>!n.has(e)))throw Error(`В сохранённых расходах найден неизвестный участник.`)}}},a=new Intl.NumberFormat(`ru-RU`,{style:`currency`,currency:`RUB`,minimumFractionDigits:2,maximumFractionDigits:2});function o(e){return a.format(e/100)}function s(e){let t=e.trim();if(!t)throw Error(`Введите сумму расхода.`);if(!/^\d+(?:[.,]\d{1,2})?$/.test(t))throw Error(`Введите сумму числом, используя не более двух знаков после запятой.`);let n=Number(t.replace(`,`,`.`));if(!Number.isFinite(n)||n<=0)throw Error(`Сумма должна быть больше нуля.`);if(n>1e9)throw Error(`Сумма слишком большая.`);let r=Math.round(n*100);if(!Number.isSafeInteger(r)||r<=0)throw Error(`Укажите сумму не меньше одной копейки.`);return r}function c(e){return e.replaceAll(`&`,`&amp;`).replaceAll(`<`,`&lt;`).replaceAll(`>`,`&gt;`).replaceAll(`"`,`&quot;`).replaceAll(`'`,`&#039;`)}var l=new Intl.DateTimeFormat(`ru-RU`,{day:`numeric`,month:`short`,year:`numeric`}),u=class{root;storage;trip=new i;status=`loading`;isSaving=!1;loadError=``;saveError=``;constructor(e,t){this.root=e,this.storage=t,this.root.addEventListener(`submit`,e=>this.handleSubmit(e)),this.root.addEventListener(`click`,e=>this.handleClick(e))}async start(){this.status=`loading`,this.loadError=``,this.render();try{let e=await this.storage.load();this.trip=e?i.fromSnapshot(e):new i,this.status=`ready`}catch(e){this.status=`error`,this.loadError=this.getErrorMessage(e,`Не удалось загрузить сохранённые данные.`)}this.render()}async handleSubmit(e){let t=e.target;if(t instanceof HTMLFormElement){if(t.id===`participant-form`){e.preventDefault();let n=new FormData(t),r=String(n.get(`participantName`)??``);try{this.trip.addParticipant(r),this.render(),await this.save()}catch(e){this.showLocalError(e)}return}if(t.id===`expense-form`){e.preventDefault();let n=new FormData(t),r=t.querySelectorAll(`input[name="splitWith"]:checked`),i=Array.from(r).map(e=>e.value);try{this.trip.addExpense({title:String(n.get(`title`)??``),amountKopecks:s(String(n.get(`amount`)??``)),payerId:String(n.get(`payerId`)??``),participantIds:i}),this.render(),await this.save()}catch(e){this.showLocalError(e)}}}}async handleClick(e){let t=e.target;if(!(t instanceof Element))return;let n=t.closest(`[data-action]`);if(!n)return;let r=n.dataset.action,i=n.dataset.id??``;if(r===`delete-expense`)this.trip.removeExpense(i),this.render(),await this.save();else if(r===`delete-participant`)try{this.trip.removeParticipant(i),this.render(),await this.save()}catch(e){this.showLocalError(e)}else r===`retry-load`?await this.start():r===`retry-save`&&await this.save()}async save(){this.isSaving=!0,this.saveError=``,this.render();try{await this.storage.save(this.trip.toSnapshot())}catch(e){this.saveError=this.getErrorMessage(e,`Не удалось сохранить изменения.`)}finally{this.isSaving=!1,this.render()}}showLocalError(e){let t=this.getErrorMessage(e,`Проверьте введённые данные.`),n=this.root.querySelector(`#form-message`);n?(n.textContent=t,n.hidden=!1):window.alert(t)}getErrorMessage(e,t){return e instanceof Error?e.message:t}render(){if(this.status===`loading`){this.root.innerHTML=this.renderLoading();return}if(this.status===`error`){this.root.innerHTML=this.renderLoadError();return}this.root.innerHTML=this.renderDashboard()}renderLoading(){return`
      <main class="state-screen">
        <div class="state-card">
          <span class="brand-mark">½</span>
          <div class="spinner" aria-hidden="true"></div>
          <h1>Загружаем ваши расходы</h1>
          <p>Подключаем локальное хранилище и восстанавливаем данные.</p>
        </div>
      </main>
    `}renderLoadError(){return`
      <main class="state-screen">
        <div class="state-card error-card">
          <span class="brand-mark">½</span>
          <div class="state-icon">!</div>
          <p class="eyebrow">ПРОБЛЕМА С ХРАНИЛИЩЕМ</p>
          <h1>Не удалось загрузить данные</h1>
          <p>${c(this.loadError)}</p>
          <button class="button button-primary" data-action="retry-load" type="button">Повторить загрузку</button>
          <p class="state-hint">Ваши данные не были удалены. Проверьте доступ браузера к IndexedDB.</p>
        </div>
      </main>
    `}renderDashboard(){let t=this.trip.getBalances(),n=e.calculate(t),r=this.trip.totalSpentKopecks,i=this.trip.participantCount>0?Math.round(r/this.trip.participantCount):0;return`
      <div class="app-shell">
        <header class="topbar">
          <a class="brand" href="./" aria-label="Пополам — главная">
            <span class="brand-mark">½</span>
            <span class="brand-name">пополам<span>.</span></span>
          </a>
          <div class="topbar-right">
            <span class="storage-indicator"><span class="status-dot"></span> Данные сохраняются в этом браузере</span>
            <span class="avatar-mini">${this.trip.participantCount}</span>
          </div>
        </header>

        <main class="page-content">
          <section class="welcome-row">
            <div>
              <p class="eyebrow">ОБЩИЕ РАСХОДЫ БЕЗ ЛИШНИХ ПОДСЧЁТОВ</p>
              <h1>Всё честно. <span>До копейки.</span></h1>
              <p class="welcome-copy">Добавляйте покупки, делите расходы и сразу видите, кто кому сколько должен.</p>
            </div>
            <div class="welcome-decoration" aria-hidden="true">
              <span class="deco-circle deco-one"></span>
              <span class="deco-circle deco-two"></span>
              <span class="deco-symbol">½</span>
            </div>
          </section>

          ${this.renderSaveError()}

          <section class="stats-grid" aria-label="Сводка">
            <article class="stat-card stat-primary">
              <div class="stat-label">Всего потрачено <span class="stat-icon">↗</span></div>
              <div class="stat-value">${o(r)}</div>
              <div class="stat-foot">Сумма всех расходов</div>
            </article>
            <article class="stat-card">
              <div class="stat-label">Участники <span class="stat-icon stat-icon-soft">♧</span></div>
              <div class="stat-value">${this.trip.participantCount}</div>
              <div class="stat-foot">Человек в расчёте</div>
            </article>
            <article class="stat-card">
              <div class="stat-label">Расходы <span class="stat-icon stat-icon-soft">＋</span></div>
              <div class="stat-value">${this.trip.expenseCount}</div>
              <div class="stat-foot">Добавлено записей</div>
            </article>
            <article class="stat-card">
              <div class="stat-label">В среднем на человека <span class="stat-icon stat-icon-soft">◎</span></div>
              <div class="stat-value">${o(i)}</div>
              <div class="stat-foot">Общая сумма ÷ участники</div>
            </article>
          </section>

          <section class="main-grid">
            <div class="main-column">
              <section class="panel expense-panel">
                <div class="panel-heading">
                  <div>
                    <p class="eyebrow">ВАША КОМАНДА</p>
                    <h2>Добавить расход</h2>
                  </div>
                  <span class="panel-number">01</span>
                </div>
                ${this.renderExpenseForm()}
              </section>

              <section class="panel history-panel">
                <div class="panel-heading">
                  <div>
                    <p class="eyebrow">ЧТО УЖЕ ОПЛАЧЕНО</p>
                    <h2>История расходов <span class="heading-count">${this.trip.expenseCount}</span></h2>
                  </div>
                  <span class="panel-number">02</span>
                </div>
                ${this.renderExpenses()}
              </section>
            </div>

            <aside class="side-column">
              <section class="panel people-panel">
                <div class="panel-heading">
                  <div>
                    <p class="eyebrow">КТО УЧАСТВУЕТ</p>
                    <h2>Участники <span class="heading-count">${this.trip.participantCount}</span></h2>
                  </div>
                  <span class="panel-number">03</span>
                </div>
                <form id="participant-form" class="participant-form">
                  <label class="visually-hidden" for="participantName">Имя участника</label>
                  <input id="participantName" name="participantName" type="text" maxlength="30" placeholder="Например, Анна" required>
                  <button class="button button-add" type="submit" ${this.isSaving?`disabled`:``} aria-label="Добавить участника">＋</button>
                </form>
                <div class="participants-list">${this.renderParticipants(t)}</div>
              </section>

              <section class="panel settlement-panel">
                <div class="panel-heading">
                  <div>
                    <p class="eyebrow">ФИНАЛЬНЫЙ РАСЧЁТ</p>
                    <h2>Кто кому должен</h2>
                  </div>
                  <span class="settlement-sparkle">✳</span>
                </div>
                ${this.renderSettlements(n,t)}
              </section>
            </aside>
          </section>

          <footer class="page-footer">
            <span>пополам<span class="footer-dot">.</span> — меньше споров, больше хороших поездок</span>
            <span>Учебный проект · ИТ-24107 · Ринат К. и Никита Т.</span>
          </footer>
        </main>
      </div>
    `}renderSaveError(){return this.saveError?`
      <div class="notice notice-error" role="alert">
        <div><strong>Не удалось сохранить изменения</strong><span>${c(this.saveError)}</span></div>
        <button class="button button-small" type="button" data-action="retry-save" ${this.isSaving?`disabled`:``}>Повторить</button>
      </div>
    `:``}renderExpenseForm(){let e=this.trip.getParticipants();return e.length===0?`<div class="empty-inline"><span class="empty-icon">＋</span><p>Сначала добавьте хотя бы одного участника — тогда можно будет записать общий расход.</p></div>`:`
      <form id="expense-form" class="expense-form">
        <div class="form-row form-row-main">
          <div class="field field-wide">
            <label for="expenseTitle">На что потратили?</label>
            <input id="expenseTitle" name="title" type="text" maxlength="60" placeholder="Например, продукты на ужин" required>
          </div>
          <div class="field field-amount">
            <label for="expenseAmount">Сумма, ₽</label>
            <div class="money-input-wrap"><input id="expenseAmount" name="amount" type="text" inputmode="decimal" placeholder="0,00" required><span>₽</span></div>
          </div>
        </div>
        <div class="form-row">
          <div class="field field-payer">
            <label for="payerId">Кто оплатил?</label>
            <select id="payerId" name="payerId" required>${e.map(e=>`<option value="${c(e.id)}">${c(e.name)}</option>`).join(``)}</select>
          </div>
        </div>
        <div class="field split-field">
          <div class="split-heading"><label>Разделить между</label><span>Можно выбрать нескольких</span></div>
          <div class="split-people">${e.map(e=>`
        <label class="check-person">
          <input type="checkbox" name="splitWith" value="${c(e.id)}" checked>
          <span class="check-avatar">${c(e.initial)}</span>
          <span>${c(e.name)}</span>
        </label>
      `).join(``)}</div>
        </div>
        <div id="form-message" class="form-message" role="alert" hidden></div>
        <div class="form-actions">
          <span class="form-note"><span class="tiny-check">✓</span> Доли рассчитываются автоматически</span>
          <button class="button button-primary" type="submit" ${this.isSaving?`disabled`:``}>Добавить расход <span>→</span></button>
        </div>
      </form>
    `}renderExpenses(){let e=this.trip.getParticipants(),t=new Map(e.map(e=>[e.id,e.name])),n=[...this.trip.getExpenses()].sort((e,t)=>new Date(t.createdAt).getTime()-new Date(e.createdAt).getTime());return n.length===0?`
        <div class="empty-state">
          <div class="empty-illustration">◌</div>
          <h3>Пока нет расходов</h3>
          <p>Добавьте первую покупку или оплату — она появится здесь.</p>
        </div>
      `:`
      <div class="expense-list">
        ${n.map(e=>{let n=t.get(e.payerId)??`Неизвестный участник`,r=new Date(e.createdAt),i=Number.isNaN(r.getTime())?`Дата не указана`:l.format(r);return`
            <article class="expense-item">
              <div class="expense-symbol">${this.getExpenseSymbol(e.title)}</div>
              <div class="expense-info">
                <strong>${c(e.title)}</strong>
                <span>${c(n)} оплатил · ${i}</span>
                <small>Делится на ${e.participantIds.length}</small>
              </div>
              <div class="expense-amount">${o(e.amountKopecks)}</div>
              <button class="icon-button delete-button" type="button" data-action="delete-expense" data-id="${c(e.id)}" aria-label="Удалить расход ${c(e.title)}" ${this.isSaving?`disabled`:``}>×</button>
            </article>
          `}).join(``)}
      </div>
    `}renderParticipants(e){return e.length===0?`<div class="participants-empty">Добавленные участники появятся здесь.</div>`:e.map((e,t)=>{let n=e.balanceKopecks>0?`positive`:e.balanceKopecks<0?`negative`:`neutral`,r=e.balanceKopecks>0?`получит ${o(e.balanceKopecks)}`:e.balanceKopecks<0?`должен ${o(-e.balanceKopecks)}`:`всё рассчитано`;return`
        <article class="person-row">
          <div class="person-avatar avatar-color-${t%5}">${c(e.participant.initial)}</div>
          <div class="person-details"><strong>${c(e.participant.name)}</strong><span>Оплатил ${o(e.paidKopecks)}</span></div>
          <div class="person-balance ${n}">${r}</div>
          <button class="icon-button person-delete" type="button" data-action="delete-participant" data-id="${c(e.participant.id)}" aria-label="Удалить участника ${c(e.participant.name)}" ${this.isSaving?`disabled`:``}>×</button>
        </article>
      `}).join(``)}renderSettlements(e,t){if(t.length<2||this.trip.expenseCount===0)return`<div class="settlement-empty"><span>↗</span><p>Когда появятся расходы, здесь будет показано, как удобно рассчитаться.</p></div>`;if(e.length===0)return`<div class="settlement-done"><span>✓</span><div><strong>Все в расчёте!</strong><p>Никто никому ничего не должен.</p></div></div>`;let n=new Map(t.map(e=>[e.participant.id,e.participant.name]));return`
      <div class="settlement-list">
        ${e.map(e=>`
          <div class="settlement-item">
            <div class="settlement-people">
              <span class="settlement-from">${c(n.get(e.fromParticipantId)??`Участник`)}</span>
              <span class="settlement-arrow">→</span>
              <span class="settlement-to">${c(n.get(e.toParticipantId)??`Участник`)}</span>
            </div>
            <strong>${o(e.amountKopecks)}</strong>
          </div>
        `).join(``)}
      </div>
      <p class="settlement-caption">Эти переводы полностью закрывают долги: суммы должников распределяются между участниками с положительным балансом.</p>
    `}getExpenseSymbol(e){let t=e.toLocaleLowerCase(`ru-RU`);return t.includes(`еда`)||t.includes(`продукт`)||t.includes(`ужин`)||t.includes(`коф`)?`⌁`:t.includes(`такси`)||t.includes(`бензин`)||t.includes(`дорог`)?`↗`:t.includes(`отел`)||t.includes(`жиль`)||t.includes(`кварт`)?`⌂`:`₽`}},d=class{mode;constructor(e=`load`){this.mode=e}async load(){if(await Promise.resolve(),this.mode===`load`)throw Error(`Демонстрационная ошибка: хранилище временно недоступно.`);return null}async save(e){throw await Promise.resolve(),Error(`Демонстрационная ошибка: запись в хранилище отклонена.`)}},f=`trip-state`,p=`current-trip`,m=class{databaseName;databasePromise;constructor(e=`popolam-database`){this.databaseName=e}async load(){let e=await this.openDatabase();return new Promise((t,n)=>{let r=e.transaction(f,`readonly`),i=r.objectStore(f).get(p);i.onsuccess=()=>t(i.result??null),i.onerror=()=>n(i.error??Error(`Не удалось прочитать данные.`)),r.onabort=()=>n(r.error??Error(`Чтение было прервано.`))})}async save(e){let t=await this.openDatabase();return new Promise((n,r)=>{let i=t.transaction(f,`readwrite`);i.objectStore(f).put(e,p),i.oncomplete=()=>n(),i.onerror=()=>r(i.error??Error(`Не удалось сохранить данные.`)),i.onabort=()=>r(i.error??Error(`Сохранение было прервано.`))})}openDatabase(){if(this.databasePromise)return this.databasePromise;let e=new Promise((e,t)=>{if(typeof indexedDB>`u`){t(Error(`Браузер не поддерживает IndexedDB. Откройте приложение через современный браузер.`));return}let n=indexedDB.open(this.databaseName,1);n.onupgradeneeded=()=>{let e=n.result;e.objectStoreNames.contains(f)||e.createObjectStore(f)},n.onsuccess=()=>e(n.result),n.onerror=()=>t(n.error??Error(`Не удалось открыть хранилище браузера.`)),n.onblocked=()=>t(Error(`Хранилище занято другой вкладкой. Закройте лишние вкладки и повторите попытку.`))}).catch(e=>{throw this.databasePromise=void 0,e});return this.databasePromise=e,e}},h=document.querySelector(`#app`);if(!h)throw Error(`В index.html не найден корневой элемент #app.`);var g=new URLSearchParams(window.location.search).get(`demoStorageError`);new u(h,g===`load`?new d(`load`):g===`save`?new d(`save`):new m).start();