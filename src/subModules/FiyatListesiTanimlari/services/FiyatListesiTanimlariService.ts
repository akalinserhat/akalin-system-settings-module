/**
 * @file FiyatListesiTanimlariService.ts
 * @description Fiyat listesi tanımları ve dinamik fiyat listesi türleri için API servis katmanı.
 */

import { BaseService } from '../../../services/BaseService';
import { httpClient } from '../../../services/httpClient';
import {
  FiyatListesiTanimlariDto,
  FiyatListesiTanimlariCreateDto,
  FiyatListesiTanimlariUpdateDto,
  FiyatListesiTuruDto,
  FiyatListesiTuruCreateDto
} from '../dtos/FiyatListesiTanimlariDto';

export class FiyatListesiTanimlariService extends BaseService<FiyatListesiTanimlariDto, FiyatListesiTanimlariCreateDto, FiyatListesiTanimlariUpdateDto> {
  constructor() {
    super('/api/FiyatListesiTanimlari');
  }

  async getSonrakiKod(): Promise<string> {
    const res: any = await httpClient.get('/api/FiyatListesiTanimlari/sonraki-kod');
    return res?.data?.code || 'FT-0001';
  }

  async getTurler(): Promise<FiyatListesiTuruDto[]> {
    const res: any = await httpClient.get('/api/FiyatListesiTurleri');
    return Array.isArray(res?.data) ? res.data : [];
  }

  async createTur(dto: FiyatListesiTuruCreateDto): Promise<FiyatListesiTuruDto> {
    const res: any = await httpClient.post('/api/FiyatListesiTurleri', dto);
    return res.data;
  }

  async deleteTur(id: number): Promise<void> {
    await httpClient.delete(`/api/FiyatListesiTurleri/${id}`);
  }

  async getParaBirimleri(): Promise<any[]> {
    const res: any = await httpClient.get('/api/ParaBirimleri');
    return Array.isArray(res?.data) ? res.data : [];
  }
}

export const fiyatListesiTanimlariService = new FiyatListesiTanimlariService();
