import './styles.css';
import { App } from './ui/App';
import { FailingTripStorage } from './storage/FailingTripStorage';
import { IndexedDbTripStorage } from './storage/IndexedDbTripStorage';

const root = document.querySelector<HTMLElement>('#app');

if (!root) {
  throw new Error('В index.html не найден корневой элемент #app.');
}

// Режимы ошибки нужны только для демонстрации отказа асинхронного хранилища.
const demoMode = new URLSearchParams(window.location.search).get('demoStorageError');
const storage = demoMode === 'load'
  ? new FailingTripStorage('load')
  : demoMode === 'save'
    ? new FailingTripStorage('save')
    : new IndexedDbTripStorage();

const app = new App(root, storage);
void app.start();
