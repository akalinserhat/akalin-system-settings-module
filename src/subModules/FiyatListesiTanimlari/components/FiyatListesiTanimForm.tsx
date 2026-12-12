/**
 * @file FiyatListesiTanimForm.tsx
 * @description
 * Fiyat listesi tanımı oluşturma ve düzenleme formu. BaseCardPage / BasePopup iskeleti üzerinde
 * liste kodu, adı, dinamik liste türü (Toptan, Perakende ve kullanıcı tanımlı özel türler),
 * para birimi, KDV durumu ve aktiflik bilgilerini yönetir.
 */

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import {
    BasePopup,
    BaseCardPage,
    ParaBirimiSecici,
    BaseDropdownSecici,
    AlertDialog,
    type DropdownOption,
    BaseInput,
    BaseSwitch,
    NotInput,
    FieldError
} from '@akalin/ui';
import { Tag } from 'lucide-react';
import {
    validateFiyatListesiTanimField,
    validateFiyatListesiTanimForm,
    validateFiyatListesiTuru,
    type FiyatListesiTanimFormData
} from '../validators/fiyatListesiTanimValidation';
import { getFiyatListesiTanimDefaultValues } from '../defaults/fiyatListesiTanimDefaultValue';
import { fiyatListesiTanimlariService } from '../services/FiyatListesiTanimlariService';
import { type FiyatListesiTuruDto } from '../dtos/FiyatListesiTanimlariDto';

const mapTurKodToSistemFiyatTuru = (kod?: string): number => {
    const upper = (kod || '').toUpperCase();
    if (upper === 'TOPTAN') return 1;
    if (upper === 'PERAKENDE') return 3;
    return 4;
};

// --- FiyatListeTuruSecici Component ---
interface FiyatListeTuruSeciciProps {
    value: number | null;
    turler: FiyatListesiTuruDto[];
    fallbackLabel?: string;
    loading?: boolean;
    error?: boolean | string;
    onChange: (turId: number, tur?: FiyatListesiTuruDto) => void;
    onCreateOption: (ad: string) => Promise<void>;
    onRequestDelete: (tur: FiyatListesiTuruDto) => void;
}

const FiyatListeTuruSecici: React.FC<FiyatListeTuruSeciciProps> = ({
    value,
    turler,
    fallbackLabel,
    loading = false,
    error,
    onChange,
    onCreateOption,
    onRequestDelete
}) => {
    const { t } = useTranslation();

    const options: DropdownOption[] = useMemo(() => {
        return turler.map((tur) => {
            const label = tur.sistemVarsayilaniMi ? String(t(tur.ad, tur.ad)) : tur.ad;
            return {
                id: String(tur.id),
                label,
                searchText: label,
                rawValue: tur,
                ...(!tur.sistemVarsayilaniMi
                    ? {
                        onDelete: () => onRequestDelete(tur),
                        deleteTitle: String(t('FiyatListesi_turSil', 'Liste Türünü Sil'))
                    }
                    : {})
            };
        });
    }, [turler, onRequestDelete, t]);

    const selectedOpt = value ? options.find((o) => o.id === String(value)) : undefined;
    const selectedText = selectedOpt
        ? String(selectedOpt.label)
        : (fallbackLabel ? String(t(fallbackLabel, fallbackLabel)) : undefined);

    return (
        <BaseDropdownSecici
            value={value ? String(value) : ''}
            onChange={(id, rawValue) => {
                const numericId = Number(id);
                if (!Number.isNaN(numericId) && numericId > 0) {
                    onChange(numericId, rawValue as FiyatListesiTuruDto | undefined);
                }
            }}
            options={options}
            disabled={loading}
            clearable={false}
            error={error}
            displayText={selectedText}
            placeholder={
                loading
                    ? String(t('auto_yukleniyor_4deb', 'Yükleniyor...'))
                    : String(t('FiyatListesi_turSeciniz', 'Liste türü seçiniz...'))
            }
            emptyMessage={String(t('FiyatListesi_turBulunamadi', 'Liste türü bulunamadı'))}
            onCreateOption={onCreateOption}
            createOptionLabel={(text) =>
                String(t('FiyatListesi_turOlusturEtiket', '"{{ad}}" türünü oluştur', { ad: text }))
            }
            createOptionActionLabel={String(t('FiyatListesi_yeniTurOlustur', 'Yeni Liste Türü Oluştur...'))}
            createOptionPlaceholder={String(t('FiyatListesi_yeniTurPlaceholder', 'Yeni tür adını yazıp Enter\'a basın...'))}
        />
    );
};

// --- KDVDurumuSecici Component ---
interface KDVDurumuSeciciProps {
    value?: boolean;
    onChange?: (val: boolean) => void;
}

const KDVDurumuSecici: React.FC<KDVDurumuSeciciProps> = ({ value, onChange }) => {
    const { t } = useTranslation();
    const options: DropdownOption[] = [
        { id: 'false', label: t('FiyatListesi_kdvHaric', 'KDV Hariç') },
        { id: 'true', label: t('FiyatListesi_kdvDahil', 'KDV Dahil') }
    ];

    const selectedText = value ? t('FiyatListesi_kdvDahil', 'KDV Dahil') : t('FiyatListesi_kdvHaric', 'KDV Hariç');

    return (
        <BaseDropdownSecici
            value={value ? 'true' : 'false'}
            onChange={(id) => onChange?.(id === 'true')}
            options={options}
            clearable={false}
            displayText={selectedText}
        />
    );
};

// --- Main FiyatListesiTanimForm Component ---
export interface FiyatListesiTanimFormProps {
    initialData?: any;
    onSuccess: () => void;
    onCancel: () => void;
    onDirtyChange: (isDirty: boolean) => void;
    asModal?: boolean;
}

const FiyatListesiTanimForm: React.FC<FiyatListesiTanimFormProps> = ({
    initialData,
    onSuccess,
    onCancel,
    onDirtyChange,
    asModal = false
}) => {
    const { t } = useTranslation();
    const [formData, setFormData] = useState<FiyatListesiTanimFormData>(() => {
        const defaults = getFiyatListesiTanimDefaultValues();
        if (initialData) {
            return {
                ...defaults,
                kod: initialData.kod || defaults.kod,
                ad: initialData.ad || '',
                aciklama: initialData.aciklama || '',
                fiyatTuru: initialData.fiyatTuru || defaults.fiyatTuru,
                fiyatListesiTuruId: initialData.fiyatListesiTuruId ?? null,
                dovizCinsi: initialData.dovizCinsi || defaults.dovizCinsi,
                kdvDahilMi: initialData.kdvDahilMi !== undefined ? initialData.kdvDahilMi : defaults.kdvDahilMi,
                aktifMi: initialData.aktifMi !== undefined ? initialData.aktifMi : true
            };
        }
        return defaults;
    });
    const [paraBirimleri, setParaBirimleri] = useState<any[]>([]);
    const [turler, setTurler] = useState<FiyatListesiTuruDto[]>([]);
    const [turlerLoading, setTurlerLoading] = useState<boolean>(true);
    const [deleteTurTarget, setDeleteTurTarget] = useState<FiyatListesiTuruDto | null>(null);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [saving, setSaving] = useState(false);

    const adInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        let isMounted = true;
        fiyatListesiTanimlariService.getParaBirimleri()
            .then(data => {
                if (isMounted) setParaBirimleri(data);
            })
            .catch(() => {});

        setTurlerLoading(true);
        fiyatListesiTanimlariService.getTurler()
            .then(data => {
                if (isMounted) setTurler(data);
            })
            .catch(() => {
                if (isMounted) {
                    toast.error(t('FiyatListesi_turlerYuklenemedi', 'Liste türleri yüklenirken hata oluştu.'));
                }
            })
            .finally(() => {
                if (isMounted) setTurlerLoading(false);
            });

        return () => { isMounted = false; };
    }, [t]);

    useEffect(() => {
        if (initialData) {
            setFormData({
                kod: initialData.kod || '',
                ad: initialData.ad || '',
                aciklama: initialData.aciklama || '',
                fiyatTuru: initialData.fiyatTuru || 1,
                fiyatListesiTuruId: initialData.fiyatListesiTuruId ?? null,
                dovizCinsi: initialData.dovizCinsi || 'TRY',
                kdvDahilMi: initialData.kdvDahilMi || false,
                aktifMi: initialData.aktifMi !== undefined ? initialData.aktifMi : true
            });
        } else {
            fiyatListesiTanimlariService.getSonrakiKod()
                .then(code => setFormData(prev => ({ ...prev, kod: code })))
                .catch(() => setFormData(prev => ({ ...prev, kod: 'FT-0001' })));
        }

        const focusTimer = setTimeout(() => {
            if (adInputRef.current) adInputRef.current.focus();
        }, 100);
        return () => clearTimeout(focusTimer);
    }, [initialData]);

    // Tür listesi yüklendiğinde boş fiyatListesiTuruId değerini varsayılan/eşleşen türe bağla
    useEffect(() => {
        if (turler.length === 0) return;

        setFormData(prev => {
            if (prev.fiyatListesiTuruId && turler.some(item => item.id === prev.fiyatListesiTuruId)) {
                return prev;
            }
            const targetKod = prev.fiyatTuru === 3 ? 'PERAKENDE' : 'TOPTAN';
            const matched = turler.find(item => item.kod.toUpperCase() === targetKod) || turler[0];
            if (!matched) return prev;
            return {
                ...prev,
                fiyatListesiTuruId: matched.id,
                fiyatTuru: mapTurKodToSistemFiyatTuru(matched.kod)
            };
        });
    }, [turler]);

    const handleChange = useCallback((field: keyof FiyatListesiTanimFormData, value: any) => {
        setFormData(prev => ({ ...prev, [field]: value }));

        const nextData = { ...formData, [field]: value };
        const isDirty = initialData
            ? nextData.kod !== (initialData.kod || '') ||
              nextData.ad !== (initialData.ad || '') ||
              nextData.aciklama !== (initialData.aciklama || '') ||
              nextData.fiyatListesiTuruId !== (initialData.fiyatListesiTuruId ?? null) ||
              nextData.dovizCinsi !== (initialData.dovizCinsi || 'TRY') ||
              nextData.kdvDahilMi !== (initialData.kdvDahilMi || false) ||
              nextData.aktifMi !== (initialData.aktifMi !== undefined ? initialData.aktifMi : true)
            : true;
        onDirtyChange(isDirty);

        setErrors(prev => {
            if (!prev[field]) return prev;
            const next = { ...prev };
            delete next[field];
            return next;
        });
    }, [formData, initialData, onDirtyChange]);

    const handleTurChange = useCallback((turId: number, selectedTur?: FiyatListesiTuruDto) => {
        const matched = selectedTur || turler.find(item => item.id === turId);
        const nextFiyatTuru = mapTurKodToSistemFiyatTuru(matched?.kod);

        setFormData(prev => ({
            ...prev,
            fiyatListesiTuruId: turId,
            fiyatTuru: nextFiyatTuru
        }));

        const isDirty = initialData
            ? formData.kod !== (initialData.kod || '') ||
              formData.ad !== (initialData.ad || '') ||
              formData.aciklama !== (initialData.aciklama || '') ||
              turId !== (initialData.fiyatListesiTuruId ?? null) ||
              formData.dovizCinsi !== (initialData.dovizCinsi || 'TRY') ||
              formData.kdvDahilMi !== (initialData.kdvDahilMi || false) ||
              formData.aktifMi !== (initialData.aktifMi !== undefined ? initialData.aktifMi : true)
            : true;
        onDirtyChange(isDirty);

        setErrors(prev => {
            if (!prev.fiyatListesiTuruId) return prev;
            const next = { ...prev };
            delete next.fiyatListesiTuruId;
            return next;
        });
    }, [turler, formData, initialData, onDirtyChange]);

    const handleCreateCustomTur = useCallback(async (rawAd: string) => {
        const validationErrors = validateFiyatListesiTuru(rawAd, turler, t);
        if (Object.keys(validationErrors).length > 0) {
            const firstErr = validationErrors.ad || Object.values(validationErrors)[0];
            toast.error(firstErr);
            throw new Error(firstErr);
        }

        const ad = rawAd.trim();
        try {
            const created = await fiyatListesiTanimlariService.createTur({ ad });
            setTurler(prev => {
                const exists = prev.some(item => item.id === created.id);
                if (exists) return prev;
                return [...prev, created];
            });
            handleTurChange(created.id, created);
            toast.success(t('FiyatListesi_turOlusturuldu', 'Liste türü başarıyla oluşturuldu.'));
        } catch (err: any) {
            const msg =
                err?.response?.data?.mesaj ||
                err?.response?.data?.message ||
                t('FiyatListesi_turOlusturmaHata', 'Liste türü oluşturulurken bir hata oluştu.');
            toast.error(msg);
            throw new Error(msg);
        }
    }, [turler, handleTurChange, t]);

    const handleDeleteTurConfirm = useCallback(async () => {
        if (!deleteTurTarget) return;
        try {
            await fiyatListesiTanimlariService.deleteTur(deleteTurTarget.id);
            const remaining = turler.filter(item => item.id !== deleteTurTarget.id);
            setTurler(remaining);
            if (formData.fiyatListesiTuruId === deleteTurTarget.id) {
                const fallbackTur = remaining.find(item => item.kod.toUpperCase() === 'TOPTAN') || remaining[0];
                setFormData(prev => ({
                    ...prev,
                    fiyatListesiTuruId: fallbackTur?.id ?? null,
                    fiyatTuru: mapTurKodToSistemFiyatTuru(fallbackTur?.kod)
                }));
            }
            toast.success(t('FiyatListesi_turSilindi', 'Liste türü başarıyla silindi.'));
            setDeleteTurTarget(null);
        } catch (err: any) {
            const msg =
                err?.response?.data?.mesaj ||
                err?.response?.data?.message ||
                t('FiyatListesi_turSilinemedi', 'Liste türü silinirken bir hata oluştu.');
            toast.error(msg);
            setDeleteTurTarget(null);
        }
    }, [deleteTurTarget, turler, formData.fiyatListesiTuruId, t]);

    const handleParaBirimiChange = useCallback((_id: any, rawValue: any) => {
        handleChange('dovizCinsi', rawValue?.kod || 'TRY');
    }, [handleChange]);

    const handleBlur = (field: keyof FiyatListesiTanimFormData) => {
        const error = validateFiyatListesiTanimField(field, formData[field], t);
        setErrors(prev => {
            if (error) {
                return { ...prev, [field]: error };
            }
            const next = { ...prev };
            delete next[field];
            return next;
        });
    };

    const handleSave = async () => {
        const validationErrors = validateFiyatListesiTanimForm(formData, t);
        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors);
            toast.error(Object.values(validationErrors).join(' • '));
            return;
        }

        setSaving(true);

        try {
            if (initialData?.id) {
                await fiyatListesiTanimlariService.update(initialData.id, formData as any);
                toast.success(t('FiyatListesiTanimi_guncellendi', 'Fiyat tanımı başarıyla güncellendi.'));
            } else {
                await fiyatListesiTanimlariService.create(formData as any);
                toast.success(t('FiyatListesiTanimi_kaydedildi', 'Fiyat tanımı başarıyla oluşturuldu.'));
            }
            onSuccess();
        } catch (error: any) {
            toast.error(error?.response?.data?.mesaj || t('Hata_kaydetmeBasarisiz', 'Kaydetme işlemi sırasında hata oluştu.'));
        } finally {
            setSaving(false);
        }
    };

    const selectedParaBirimiId = paraBirimleri.find(p => p.kod === formData.dovizCinsi)?.id;

    const isEditing = Boolean(initialData?.id);
    const titleText = isEditing 
        ? (formData.ad || t('FiyatListesi_duzenleTitle', 'Fiyat Listesi Düzenle')) 
        : t('FiyatListesi_yeniTitle', 'Yeni Fiyat Listesi');

    const formContent = (
        <div className="dynamic-form-fields-container">
            <div className="form-grid">
                <div className="form-group">
                    <label className="form-label required">{t('FiyatListesi_kod', 'Liste Kodu')}</label>
                    <BaseInput
                        type="text"
                        value={formData.kod}
                        onChange={(e) => handleChange('kod', e.target.value)}
                        onBlur={() => handleBlur('kod')}
                        error={!!errors.kod}
                    />
                    <FieldError error={errors.kod} />
                </div>

                <div className="form-group">
                    <label className="form-label required">{t('FiyatListesi_ad', 'Liste Adı')}</label>
                    <BaseInput
                        ref={adInputRef}
                        type="text"
                        value={formData.ad}
                        onChange={(e) => handleChange('ad', e.target.value)}
                        onBlur={() => handleBlur('ad')}
                        placeholder={t('FiyatListesi_ornekListeAdi', 'Örn: 2026 Perakende Fiyat Listesi')}
                        error={!!errors.ad}
                    />
                    <FieldError error={errors.ad} />
                </div>

                <div className="form-group">
                    <label className="form-label required">{t('FiyatListesi_fiyatTuru', 'Liste Türü')}</label>
                    <FiyatListeTuruSecici
                        value={formData.fiyatListesiTuruId}
                        turler={turler}
                        fallbackLabel={initialData?.fiyatTuruAdi}
                        loading={turlerLoading}
                        error={!!errors.fiyatListesiTuruId}
                        onChange={handleTurChange}
                        onCreateOption={handleCreateCustomTur}
                        onRequestDelete={setDeleteTurTarget}
                    />
                    <FieldError error={errors.fiyatListesiTuruId} />
                </div>

                <div className="form-group">
                    <label className="form-label">{t('FiyatListesi_dovizCinsi', 'Para Birimi')}</label>
                    <ParaBirimiSecici
                        value={selectedParaBirimiId}
                        onChange={handleParaBirimiChange}
                        clearable={false}
                    />
                </div>

                <div className="form-group">
                    <label className="form-label">{t('FiyatListesi_kdvDurumu', 'KDV Durumu')}</label>
                    <KDVDurumuSecici
                        value={formData.kdvDahilMi}
                        onChange={(val) => handleChange('kdvDahilMi', val)}
                    />
                </div>

                <div className="form-group">
                    <label className="form-label">{t('FiyatListesi_durum', 'Durum')}</label>
                    <div className="flex items-center min-h-42">
                        <BaseSwitch
                            checked={formData.aktifMi}
                            onChange={(e) => handleChange('aktifMi', e.target.checked)}
                            label={formData.aktifMi ? t('Aktif', 'Aktif') : t('Pasif', 'Pasif')}
                        />
                    </div>
                </div>

                <div className="form-group col-span-full">
                    <label className="form-label">{t('FiyatListesi_aciklama', 'Açıklama')}</label>
                    <NotInput
                        rows={3}
                        value={formData.aciklama || ''}
                        onChange={(e) => handleChange('aciklama', e.target.value)}
                        placeholder={t('FiyatListesi_aciklamaPlaceholder', 'Fiyat listesi ile ilgili genel açıklamaları buraya yazabilirsiniz...')}
                    />
                </div>
            </div>

            <AlertDialog
                isOpen={Boolean(deleteTurTarget)}
                type="confirm"
                title={t('FiyatListesi_turSilOnayBaslik', 'Liste Türünü Sil')}
                message={t(
                    'FiyatListesi_turSilOnayMesaj',
                    '"{{ad}}" isimli liste türünü silmek istediğinize emin misiniz?',
                    { ad: deleteTurTarget?.ad || '' }
                )}
                confirmText={t('Sil', 'Sil')}
                cancelText={t('İptal', 'İptal')}
                showCancel={true}
                onClose={() => setDeleteTurTarget(null)}
                onConfirm={handleDeleteTurConfirm}
            />
        </div>
    );

    if (asModal) {
        return (
            <BasePopup
                isOpen={true}
                modalSize="lg"
                title={titleText}
                onSave={handleSave}
                isSaving={saving}
                onClose={onCancel}
            >
                {formContent}
            </BasePopup>
        );
    }

    return (
        <BaseCardPage
            id="fiyatListesiTanimCardPage"
            title={titleText}
            subtitleLeft={formData.kod || t('FiyatListesi_sayfaAltBasligi', 'Ürün ve hizmet fiyat listelerinin yönetimi.')}
            icon={<Tag size={20} />}
            showBackButton={true}
            onClose={onCancel}
            onSave={handleSave}
            isSaving={saving}
        >
            {formContent}
        </BaseCardPage>
    );
};

export default FiyatListesiTanimForm;
