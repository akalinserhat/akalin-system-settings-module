/**
 * @file FiyatListesiTanimlariDto.ts
 * @description Fiyat listesi tanımları ve dinamik liste türlerine ait DTO tip tanımları.
 */

import { BaseDto } from '../../../types';

export interface FiyatListesiTuruDto {
    id: number;
    kod: string;
    ad: string;
    sistemVarsayilaniMi: boolean;
    sira: number;
}

export interface FiyatListesiTuruCreateDto {
    ad: string;
    kod?: string;
}

export interface FiyatListesiTanimlariDto extends BaseDto {
    kod: string;
    ad: string;
    aciklama?: string;
    fiyatTuru: number;
    fiyatTuruAdi?: string;
    fiyatListesiTuruId?: number | null;
    dovizCinsi: string;
    kdvDahilMi: boolean;
    cariGrubuId?: number | null;
    cariGrubu?: any;
    aktifMi: boolean;
}

export interface FiyatListesiTanimlariCreateDto extends Omit<FiyatListesiTanimlariDto, 'id' | 'olusturulmaTarihi' | 'guncellenmeTarihi' | 'silindiMi'> {
}

export interface FiyatListesiTanimlariUpdateDto extends Partial<FiyatListesiTanimlariCreateDto> {
    id: number;
}
