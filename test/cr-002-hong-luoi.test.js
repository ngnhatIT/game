import test from 'node:test';
import { broken } from './cr-002-hong.js';

test('AC-15: hỏng riêng lưới: túi vẫn hình mới, dưới đất và cạnh vai hiện hình cũ, không ném lỗi', () => broken({ images: false, models: true }));
