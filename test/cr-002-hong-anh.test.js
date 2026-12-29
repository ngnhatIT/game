import test from 'node:test';
import { broken } from './cr-002-hong.js';

test('AC-15: hỏng riêng ảnh: túi hiện biểu tượng cũ, dưới đất và cạnh vai vẫn hình mới, không ném lỗi', () => broken({ images: true, models: false }));
