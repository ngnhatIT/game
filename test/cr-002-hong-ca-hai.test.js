import test from 'node:test';
import { broken } from './cr-002-hong.js';

test('AC-15: hỏng cả ảnh lẫn lưới của một gói: mọi nơi của gói đó lùi về hình cũ, gói khác vẫn mới, không ném lỗi', () => broken({ images: true, models: true }));
