/**
 * Webakus ERP - Depo ve Şube Tanımlama Formu (DepoForm).
 * Depo, şube ve mağaza kartlarının genel bilgilerini, adreslerini,
 * sorumlu personellerini ve hizmet bölgelerini yönetir.
 * PersonelForm / CariForm ile aynı BaseCardPage ve CSS class mimarisini kullanır.
 */

import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { Building2, MapPin, Plus, Map, Trash2 } from 'lucide-react';
import {
  BaseCardPage,
  BaseInput,
  BaseDropdownSecici,
  PhoneInput,
  AcikAdresAutocomplete,
  type AcikAdresHierarchyPatch,
  BasePopup,
  BaseSwitch,
  BaseButton,
  EkleFloatCircleButton,
  FieldError,
  useHeaderApi,
  AlertDialog
} from '@akalin/ui';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { depolarService } from '@akalin/warehouse_module';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  validateDepoField,
  validateDepoForm,
  type DepoFormData
} from '../validators/depoValidation';

export interface DepoFormProps {
  initialData?: any;
  inMemoryMode?: boolean;
  onSaveMemory?: (data: any) => void;
  returnTo?: string;
  onSuccess?: (id?: any) => void;
  onCancel?: () => void;
  onDirtyChange?: (isDirty: boolean) => void;
  onTitleChange?: (title: string) => void;
  onSavingChange?: (isSaving: boolean) => void;
}

interface HizmetBolgesiDraft {
  ilId: number | null;
  ilAdi: string | null;
  ilceId: number | null;
  ilceAdi: string | null;
  koyId: number | null;
  mahalleId: number | null;
  mahalleAdi: string | null;
  caddeSokakId: number | null;
  disKapiId: number | null;
  icKapiId: number | null;
  adres: string;
}

const emptyHizmetDraft: HizmetBolgesiDraft = {
  ilId: null,
  ilAdi: null,
  ilceId: null,
  ilceAdi: null,
  koyId: null,
  mahalleId: null,
  mahalleAdi: null,
  caddeSokakId: null,
  disKapiId: null,
  icKapiId: null,
  adres: ''
};

const normalizeId = (val: unknown): string | number | null => {
  if (val === '' || val === undefined || val === null) return null;
  return val as string | number;
};

const DepoForm: React.FC<DepoFormProps> = ({
  initialData,
  inMemoryMode = false,
  onSaveMemory,
  returnTo: customReturnTo,
  onSuccess,
  onCancel,
  onDirtyChange,
  onTitleChange,
  onSavingChange
}) => {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const routeState = (location.state as any) || {};

  const isRouteId = !inMemoryMode && !!(id && id !== 'yeni' && !isNaN(Number(id)));
  const effectiveId = initialData?.id || (isRouteId ? Number(id) : null);
  const returnTo = customReturnTo || routeState?.returnTo || '/ayarlar/sistem-ayarlari/DepolarVeSubeler';

  const [loading, setLoading] = useState(isRouteId && !initialData && !routeState?.item);
  const [activeTab, setActiveTab] = useState<string | number>('genel');
  const [isHizmetModalOpen, setIsHizmetModalOpen] = useState(false);
  const [hizmetDraft, setHizmetDraft] = useState<HizmetBolgesiDraft>(emptyHizmetDraft);
  const [hizmetError, setHizmetError] = useState<string | null>(null);
  const [hizmetPickerKey, setHizmetPickerKey] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [alertDialog, setAlertDialog] = useState<{
    isOpen: boolean;
    type?: 'info' | 'error' | 'warning' | 'success' | 'confirm';
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    onConfirm?: (() => void) | null;
  }>({
    isOpen: false,
    type: 'confirm',
    title: '',
    message: '',
    confirmText: t('Evet, Çık', 'Evet, Çık'),
    cancelText: t('auto_iptal', 'İptal'),
    onConfirm: null
  });

  const [kullanicilar] = useState([
    { id: 1, adSoyad: 'Serhat Akalın' },
    { id: 2, adSoyad: 'Ahmet Yılmaz' },
    { id: 3, adSoyad: 'Ayşe Demir' },
    { id: 4, adSoyad: 'Mehmet Kaya' }
  ]);

  const defaultState: DepoFormData = useMemo(() => ({
    ad: '',
    kod: '',
    tur: 3,
    telefon: '',
    adres: '',
    adresIlId: null,
    adresIlceId: null,
    adresBucakId: null,
    adresKoyId: null,
    adresMahalleId: null,
    adresCaddeSokakId: null,
    adresDisKapiId: null,
    adresIcKapiId: null,
    sorumluPersonelIds: [],
    aktifMi: true,
    seriTakibiYapilirMi: false,
    hizmetBolgeleri: []
  }), []);

  const mergeWithDefaults = (src?: any): DepoFormData => {
    if (!src) return { ...defaultState };
    return {
      ...defaultState,
      ...src,
      adresIlId: normalizeId(src.adresIlId ?? src.ilId),
      adresIlceId: normalizeId(src.adresIlceId ?? src.ilceId),
      adresBucakId: normalizeId(src.adresBucakId),
      adresKoyId: normalizeId(src.adresKoyId),
      adresMahalleId: normalizeId(src.adresMahalleId),
      adresCaddeSokakId: normalizeId(src.adresCaddeSokakId),
      adresDisKapiId: normalizeId(src.adresDisKapiId),
      adresIcKapiId: normalizeId(src.adresIcKapiId),
      sorumluPersonelIds: Array.isArray(src.sorumluPersonelIds) ? src.sorumluPersonelIds : [],
      hizmetBolgeleri: Array.isArray(src.hizmetBolgeleri) ? src.hizmetBolgeleri : []
    };
  };

  const [formData, setFormData] = useState<DepoFormData>(() => {
    if (initialData) return mergeWithDefaults(initialData);
    if (routeState?.item) return mergeWithDefaults(routeState.item);
    return { ...defaultState };
  });
  const [originalData, setOriginalData] = useState<DepoFormData>(() => ({ ...formData }));

  const [locationNames, setLocationNames] = useState<{ ilAdi: string | null; ilceAdi: string | null }>(() => {
    const src = initialData || routeState?.item;
    return {
      ilAdi: src?.ilAdi || null,
      ilceAdi: src?.ilceAdi || null
    };
  });

  const { setHeaderBreadcrumbOptions } = useHeaderApi() || {};

  useEffect(() => {
    if (isRouteId && !initialData && !routeState?.item) {
      setLoading(true);
      depolarService.getById(Number(id))
        .then(data => {
          const loaded = mergeWithDefaults(data);
          setFormData(loaded);
          setOriginalData(loaded);
          setLocationNames({
            ilAdi: (data as any)?.ilAdi || null,
            ilceAdi: (data as any)?.ilceAdi || null
          });
          if (onTitleChange && loaded.ad) onTitleChange(loaded.ad);
        })
        .catch(err => {
          console.error('Depo detay hatası:', err);
          toast.error(t('auto_depo_bilgileri_yuklenemedi', 'Depo bilgileri yüklenemedi.'));
          if (onCancel) onCancel();
          else navigate(returnTo, { replace: true });
        })
        .finally(() => setLoading(false));
    }
  }, [id, isRouteId, initialData]);

  useEffect(() => {
    if (initialData) {
      const merged = mergeWithDefaults(initialData);
      setFormData(merged);
      setOriginalData(merged);
      setLocationNames({
        ilAdi: initialData?.ilAdi || null,
        ilceAdi: initialData?.ilceAdi || null
      });
      if (onTitleChange && merged.ad) onTitleChange(merged.ad);
    }
  }, [initialData]);

  // Mevcut kayıtta adresIlId / adresIlceId varsa fakat ilAdi / ilceAdi gelmemişse
  // AcikAdresAutocomplete chip ve görünüm modu için adları API'den çözümle.
  useEffect(() => {
    const ilIdNum = formData.adresIlId ? Number(formData.adresIlId) : null;
    const ilceIdNum = formData.adresIlceId ? Number(formData.adresIlceId) : null;

    if (!ilIdNum) {
      if (locationNames.ilAdi || locationNames.ilceAdi) {
        setLocationNames({ ilAdi: null, ilceAdi: null });
      }
      return;
    }

    const needIl = !locationNames.ilAdi;
    const needIlce = Boolean(ilceIdNum) && !locationNames.ilceAdi;
    if (!needIl && !needIlce) return;

    let cancelled = false;
    const resolveNames = async () => {
      let nextIlAdi = locationNames.ilAdi;
      let nextIlceAdi = locationNames.ilceAdi;

      try {
        if (needIl) {
          const illerRes = await axios.get('/api/AdresYonetimi/Iller');
          const illerList = Array.isArray(illerRes.data) ? illerRes.data : [];
          const foundIl = illerList.find((item: any) => Number(item.id) === ilIdNum);
          if (foundIl) {
            nextIlAdi = foundIl.gorunurAd || foundIl.ad || null;
          }
        }

        if (needIlce && ilceIdNum) {
          const ilcelerRes = await axios.get(`/api/AdresYonetimi/Ilceler/${ilIdNum}`);
          const ilcelerList = Array.isArray(ilcelerRes.data) ? ilcelerRes.data : [];
          const foundIlce = ilcelerList.find((item: any) => Number(item.id) === ilceIdNum);
          if (foundIlce) {
            nextIlceAdi = foundIlce.gorunurAd || foundIlce.ad || null;
          }
        }

        if (!cancelled) {
          setLocationNames({ ilAdi: nextIlAdi, ilceAdi: nextIlceAdi });
        }
      } catch {
        // Ağ hatasında mevcut değerleri koru
      }
    };

    resolveNames();
    return () => {
      cancelled = true;
    };
  }, [formData.adresIlId, formData.adresIlceId, locationNames.ilAdi, locationNames.ilceAdi]);

  const recordTitle = formData.ad || (effectiveId ? t('auto_depo_karti', 'Depo Kartı') : t('auto_yeni_depo', 'Yeni Depo'));

  useEffect(() => {
    if (setHeaderBreadcrumbOptions) {
      setHeaderBreadcrumbOptions({ recordTitle });
    }
    return () => {
      if (setHeaderBreadcrumbOptions) {
        setHeaderBreadcrumbOptions(null);
      }
    };
  }, [recordTitle, setHeaderBreadcrumbOptions]);

  useEffect(() => {
    if (onTitleChange && formData.ad) {
      onTitleChange(formData.ad);
    }
  }, [formData.ad, onTitleChange]);

  const isDirty =
    formData.ad !== (originalData.ad || '') ||
    formData.kod !== (originalData.kod || '') ||
    formData.tur !== (originalData.tur || 3) ||
    (formData.telefon || '') !== (originalData.telefon || '') ||
    (formData.adres || '') !== (originalData.adres || '') ||
    normalizeId(formData.adresIlId) !== normalizeId(originalData.adresIlId) ||
    normalizeId(formData.adresIlceId) !== normalizeId(originalData.adresIlceId) ||
    normalizeId(formData.adresKoyId) !== normalizeId(originalData.adresKoyId) ||
    normalizeId(formData.adresMahalleId) !== normalizeId(originalData.adresMahalleId) ||
    normalizeId(formData.adresCaddeSokakId) !== normalizeId(originalData.adresCaddeSokakId) ||
    normalizeId(formData.adresDisKapiId) !== normalizeId(originalData.adresDisKapiId) ||
    normalizeId(formData.adresIcKapiId) !== normalizeId(originalData.adresIcKapiId) ||
    formData.aktifMi !== (originalData.aktifMi ?? true) ||
    formData.seriTakibiYapilirMi !== (originalData.seriTakibiYapilirMi ?? false) ||
    JSON.stringify(formData.sorumluPersonelIds || []) !== JSON.stringify(originalData.sorumluPersonelIds || []) ||
    JSON.stringify(formData.hizmetBolgeleri || []) !== JSON.stringify(originalData.hizmetBolgeleri || []);

  useEffect(() => {
    if (onDirtyChange) {
      onDirtyChange(isDirty);
    }
  }, [isDirty, onDirtyChange]);

  const handleFieldChange = (field: keyof DepoFormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleBlur = (field: keyof DepoFormData) => {
    const err = validateDepoField(field, formData[field], formData, t);
    setErrors(prev => {
      if (err) return { ...prev, [field]: err };
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleTypeChange = (newTypeStr: string) => {
    let typeVal = 3;
    if (newTypeStr === 'Mağaza') typeVal = 2;
    if (newTypeStr === 'Depo') typeVal = 1;
    if (newTypeStr === 'Sanal') typeVal = 5;
    if (newTypeStr === 'Lojistik') typeVal = 6;
    setFormData(prev => ({ ...prev, tur: typeVal }));
  };

  const getSelectedTypeStr = (tur: number) => {
    if (tur === 2) return 'Mağaza';
    if (tur === 1 || tur === 4) return 'Depo';
    if (tur === 5) return 'Sanal';
    if (tur === 6) return 'Lojistik';
    return 'Şube';
  };

  const doCloseNavigation = () => {
    if (onCancel) {
      onCancel();
    } else if (window.history.state && window.history.state.idx > 0) {
      navigate(-1);
    } else {
      navigate(returnTo, { replace: true });
    }
  };

  const handleClose = () => {
    if (isDirty) {
      setAlertDialog({
        isOpen: true,
        type: 'confirm',
        title: t('Kaydedilmemiş Değişiklikler', 'Kaydedilmemiş Değişiklikler'),
        message: t('common.unsaved_changes_confirm', 'Kaydedilmemiş değişiklikleriniz var. Çıkmak istediğinize emin misiniz?'),
        confirmText: t('Evet, Çık', 'Evet, Çık'),
        cancelText: t('auto_iptal', 'İptal'),
        onConfirm: () => {
          setAlertDialog(prev => ({ ...prev, isOpen: false }));
          doCloseNavigation();
        }
      });
    } else {
      doCloseNavigation();
    }
  };

  const handleSave = async (e?: any) => {
    if (e && e.preventDefault) e.preventDefault();

    const validationErrors = validateDepoForm(formData, t);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setActiveTab('genel');
      toast.error(t('auto_zorunlu_alanlari_doldurunuz', 'Lütfen zorunlu alanları doldurunuz.'));
      return;
    }

    const payload: any = { ...formData };
    [
      'adresIlId',
      'adresIlceId',
      'adresBucakId',
      'adresKoyId',
      'adresMahalleId',
      'adresCaddeSokakId',
      'adresDisKapiId',
      'adresIcKapiId'
    ].forEach(field => {
      if (payload[field] === '' || payload[field] === undefined) payload[field] = null;
    });

    try {
      setIsSaving(true);
      if (onSavingChange) onSavingChange(true);

      if (inMemoryMode) {
        const savedItem = {
          ...payload,
          ilAdi: locationNames.ilAdi,
          ilceAdi: locationNames.ilceAdi,
          id: effectiveId || (initialData?.id || Date.now())
        };
        if (onSaveMemory) {
          onSaveMemory(savedItem);
        }
        toast.success(t('depo_basariyla_kaydedildi', 'Depo başarıyla kaydedildi.'));
        setOriginalData({ ...formData });
        if (onSuccess) {
          onSuccess(savedItem.id);
        } else {
          doCloseNavigation();
        }
        return;
      }

      let res: any;
      if (effectiveId) {
        res = await depolarService.update(effectiveId, { ...payload, id: effectiveId });
      } else {
        res = await depolarService.create(payload);
      }
      toast.success(t('depo_basariyla_kaydedildi', 'Depo başarıyla kaydedildi.'));
      setOriginalData({ ...formData });
      if (onSuccess) {
        onSuccess(res?.id || effectiveId);
      } else if (window.history.state && window.history.state.idx > 0) {
        navigate(-1);
      } else {
        navigate(returnTo, { replace: true });
      }
    } catch (err) {
      console.error('Kaydetme hatası:', err);
      toast.error(t('kayit_sirasinda_hata_olustu', 'Kayıt sırasında bir hata oluştu.'));
    } finally {
      setIsSaving(false);
      if (onSavingChange) onSavingChange(false);
    }
  };

  const handleOpenHizmetModal = () => {
    setHizmetDraft(emptyHizmetDraft);
    setHizmetError(null);
    setHizmetPickerKey(prev => prev + 1);
    setIsHizmetModalOpen(true);
  };

  const handleCloseHizmetModal = () => {
    setIsHizmetModalOpen(false);
    setHizmetError(null);
  };

  const handleHizmetSelectHierarchy = async (patch: AcikAdresHierarchyPatch) => {
    setHizmetError(null);
    const nextIlId = patch.adresIlId !== undefined ? patch.adresIlId : hizmetDraft.ilId;
    const nextIlceId = patch.adresIlceId !== undefined ? patch.adresIlceId : hizmetDraft.ilceId;
    const nextKoyId = patch.adresKoyId !== undefined ? patch.adresKoyId : hizmetDraft.koyId;
    const nextMahalleId = patch.adresMahalleId !== undefined ? patch.adresMahalleId : hizmetDraft.mahalleId;
    const nextCaddeSokakId = patch.adresCaddeSokakId !== undefined ? patch.adresCaddeSokakId : null;
    const nextDisKapiId = patch.adresDisKapiId !== undefined ? patch.adresDisKapiId : null;
    const nextIcKapiId = patch.adresIcKapiId !== undefined ? patch.adresIcKapiId : null;

    let nextMahalleAdi: string | null = nextMahalleId ? hizmetDraft.mahalleAdi : null;
    if (nextMahalleId && !nextCaddeSokakId && patch.adres) {
      nextMahalleAdi = patch.adres.trim();
    } else if (nextMahalleId && !nextMahalleAdi && nextKoyId) {
      try {
        const res = await axios.get(`/api/AdresYonetimi/Mahalleler/${Number(nextKoyId)}`);
        const list = Array.isArray(res.data) ? res.data : [];
        const found = list.find((m: any) => Number(m.id) === Number(nextMahalleId));
        if (found) {
          nextMahalleAdi = found.gorunurAd || found.ad || null;
        }
      } catch {
        // Ağ hatasında mevcut değer korunur
      }
    }

    setHizmetDraft(prev => ({
      ...prev,
      ilId: nextIlId ?? null,
      ilAdi: patch.ilAdi !== undefined ? (patch.ilAdi || null) : prev.ilAdi,
      ilceId: nextIlceId ?? null,
      ilceAdi: patch.ilceAdi !== undefined ? (patch.ilceAdi || null) : prev.ilceAdi,
      koyId: nextKoyId ?? null,
      mahalleId: nextMahalleId ?? null,
      mahalleAdi: nextMahalleAdi,
      caddeSokakId: nextCaddeSokakId ?? null,
      disKapiId: nextDisKapiId ?? null,
      icKapiId: nextIcKapiId ?? null,
      adres: patch.adres
    }));
  };

  const handleAddHizmetRegion = (closeAfterAdd: boolean) => {
    if (!hizmetDraft.ilId) {
      setHizmetError(t('en_az_bir_il_secmelisiniz', 'En az bir İl seçmelisiniz.'));
      return;
    }

    const isDuplicate = formData.hizmetBolgeleri.some(hb =>
      Number(hb.ilId) === Number(hizmetDraft.ilId) &&
      (hb.ilceId ? Number(hb.ilceId) : null) === (hizmetDraft.ilceId ? Number(hizmetDraft.ilceId) : null) &&
      (hb.mahalleId ? Number(hb.mahalleId) : null) === (hizmetDraft.mahalleId ? Number(hizmetDraft.mahalleId) : null)
    );

    if (isDuplicate) {
      setHizmetError(t('bolge_zaten_ekli', 'Bu hizmet bölgesi zaten ekli.'));
      return;
    }

    const newRegion = {
      ilId: hizmetDraft.ilId,
      ilceId: hizmetDraft.ilceId,
      mahalleId: hizmetDraft.mahalleId,
      ilAdi: hizmetDraft.ilAdi,
      ilceAdi: hizmetDraft.ilceAdi,
      mahalleAdi: hizmetDraft.mahalleAdi
    };

    setFormData(prev => ({
      ...prev,
      hizmetBolgeleri: [...prev.hizmetBolgeleri, newRegion]
    }));

    if (closeAfterAdd) {
      handleCloseHizmetModal();
    } else {
      setHizmetDraft(emptyHizmetDraft);
      setHizmetError(null);
      setHizmetPickerKey(prev => prev + 1);
      toast.success(t('hizmet_bolgesi_eklendi', 'Hizmet bölgesi eklendi.'));
    }
  };

  const locationTypes = [
    { key: 'Şube', label: t('sube_unvani', 'Şube') },
    { key: 'Mağaza', label: t('magaza', 'Mağaza') },
    { key: 'Depo', label: t('depo_unvani', 'Depo') },
    { key: 'Sanal', label: t('sanal', 'Sanal') },
    { key: 'Lojistik', label: t('lojistik', 'Lojistik') }
  ];

  const tabs = [
    {
      id: 'genel',
      label: t('auto_genel_bilgiler', 'Genel Bilgiler'),
      icon: <Building2 size={18} />,
      content: (
        <div className="dynamic-form-fields-container">
          <div className="form-grid">
            <div className="form-group col-span-full">
              <label className="form-label">{t('lokasyon_tipi', 'Lokasyon Tipi')}</label>
              <div className="flex flex-wrap gap-8">
                {locationTypes.map(typeItem => {
                  const isSelected = getSelectedTypeStr(formData.tur) === typeItem.key;
                  return (
                    <button
                      key={typeItem.key}
                      type="button"
                      onClick={() => handleTypeChange(typeItem.key)}
                      className={`depo-type-btn ${isSelected ? 'active' : ''}`}
                    >
                      {typeItem.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Kısa Kod */}
            <div className="form-group">
              <label className="form-label required">
                {t('auto_kisa_kod__2928', 'Kısa Kod')}
              </label>
              <BaseInput
                type="text"
                value={formData.kod}
                onChange={(e) => handleFieldChange('kod', e.target.value)}
                onBlur={() => handleBlur('kod')}
                placeholder={t('depo_kod_ornek', 'Örn: SB-001')}
                error={Boolean(errors.kod)}
                autoFocus
              />
              <FieldError error={errors.kod} />
            </div>

            {/* Adı */}
            <div className="form-group">
              <label className="form-label required">
                {t('auto_adi__dee3', 'Adı')}
              </label>
              <BaseInput
                type="text"
                value={formData.ad}
                onChange={(e) => handleFieldChange('ad', e.target.value)}
                onBlur={() => handleBlur('ad')}
                placeholder={t('depo_ad_ornek', 'Örn: Merkez Şube')}
                error={Boolean(errors.ad)}
              />
              <FieldError error={errors.ad} />
            </div>

            {/* Telefon */}
            <div className="form-group">
              <label className="form-label">{t('telefon', 'Telefon')}</label>
              <PhoneInput
                value={formData.telefon || ''}
                onChange={(e) => handleFieldChange('telefon', typeof e === 'string' ? e : (e?.target?.value ?? ''))}
                placeholder={t('telefon_ornek', 'Örn: 0212 111 22 33')}
              />
            </div>

            {/* Sorumlu Personel */}
            <div className="form-group">
              <label className="form-label">{t('sorumlu_personel', 'Sorumlu / Yetkili Personel')}</label>
              <BaseDropdownSecici
                value={formData.sorumluPersonelIds?.length > 0 ? formData.sorumluPersonelIds[0] : ''}
                onChange={(val) =>
                  handleFieldChange('sorumluPersonelIds', val ? [Number(val)] : [])
                }
                options={kullanicilar.map(k => ({ id: k.id, label: k.adSoyad }))}
                placeholder={t('auto__atama_yapilmadi__62ea', '-- Atama Yapılmadı --')}
                clearable={true}
              />
            </div>

            {/* Adres Bilgileri */}
            <div className="form-group col-span-full">
              <AcikAdresAutocomplete
                label={t('Adres Bilgileri', 'Adres Bilgileri')}
                value={formData.adres || ''}
                ilId={formData.adresIlId ?? null}
                ilceId={formData.adresIlceId ?? null}
                ilAdi={locationNames.ilAdi}
                ilceAdi={locationNames.ilceAdi}
                adresKoyId={formData.adresKoyId ?? null}
                adresMahalleId={formData.adresMahalleId ?? null}
                adresCaddeSokakId={formData.adresCaddeSokakId ?? null}
                adresDisKapiId={formData.adresDisKapiId ?? null}
                adresIcKapiId={formData.adresIcKapiId ?? null}
                rows={3}
                placeholder={t('auto_acik_adres_placeholder', 'Cadde, sokak, mahalle, bina, kapı no...')}
                onChange={(text) => handleFieldChange('adres', text)}
                onSelectHierarchy={(patch: AcikAdresHierarchyPatch) => {
                  const ilChanged =
                    patch.adresIlId !== undefined &&
                    normalizeId(patch.adresIlId) !== normalizeId(formData.adresIlId);
                  const ilceChanged =
                    patch.adresIlceId !== undefined &&
                    normalizeId(patch.adresIlceId) !== normalizeId(formData.adresIlceId);

                  setLocationNames(prev => ({
                    ilAdi: patch.ilAdi !== undefined ? (patch.ilAdi || null) : prev.ilAdi,
                    ilceAdi: patch.ilceAdi !== undefined ? (patch.ilceAdi || null) : prev.ilceAdi
                  }));

                  setFormData(prev => ({
                    ...prev,
                    adres: patch.adres,
                    adresIlId: patch.adresIlId !== undefined ? patch.adresIlId : prev.adresIlId,
                    adresIlceId: patch.adresIlceId !== undefined ? patch.adresIlceId : prev.adresIlceId,
                    adresBucakId: ilChanged || ilceChanged ? null : prev.adresBucakId,
                    adresKoyId: patch.adresKoyId !== undefined ? patch.adresKoyId : prev.adresKoyId,
                    adresMahalleId: patch.adresMahalleId !== undefined ? patch.adresMahalleId : prev.adresMahalleId,
                    adresCaddeSokakId: patch.adresCaddeSokakId !== undefined ? patch.adresCaddeSokakId : null,
                    adresDisKapiId: patch.adresDisKapiId !== undefined ? patch.adresDisKapiId : null,
                    adresIcKapiId: patch.adresIcKapiId !== undefined ? patch.adresIcKapiId : null
                  }));
                }}
              />
            </div>
          </div>

          {/* Durum Seçenekleri */}
          <div className="depo-status-card">
            <BaseSwitch
              label={t('auto_aktif_islemlere_acik_9187', 'Aktif (İşlemlere Açık)')}
              checked={formData.aktifMi}
              onChange={(e) => handleFieldChange('aktifMi', e.target.checked)}
            />
            <BaseSwitch
              label={t('auto_seri_numarali_takip__8890', 'Seri Numaralı Takip Yapılır')}
              checked={formData.seriTakibiYapilirMi}
              onChange={(e) => handleFieldChange('seriTakibiYapilirMi', e.target.checked)}
            />
          </div>
        </div>
      )
    },
    {
      id: 'hizmet',
      label: t('auto_hizmet_bolgeleri_dag_00dd', 'Hizmet Bölgeleri (Dağıtım Ağı)'),
      icon: <Map size={18} />,
      content: (
        <div className="dynamic-form-fields-container depo-regions-tab flex flex-col gap-20">
          <div>
            <h4 className="m-0 mb-4 text-15 font-700 text-primary">
              {t('auto_dagitim_hizmet_aglar_a7cc', 'Dağıtım & Hizmet Ağları')}
            </h4>
            <p className="m-0 text-13 text-secondary">
              {t('hizmet_bolgeleri_aciklama', 'Bu lokasyonun hizmet verdiği adres sınırlarını belirleyin.')}
            </p>
          </div>

          <div className="flex flex-col gap-12">
            {formData.hizmetBolgeleri.length === 0 ? (
              <div className="depo-empty-regions">
                <Map size={32} className="text-secondary opacity-40 mb-8" />
                <h5 className="m-0 text-14 font-600 text-primary">
                  {t('auto_henuz_bir_kural_ekle_61f9', 'Henüz bir bölge kuralı eklenmemiş')}
                </h5>
                <p className="m-0 text-13 text-secondary">
                  {t('auto_liste_bossa_tum_bolg_cb3b', 'Liste boş ise tüm bölgelere teslimat/hizmet verilebilir.')}
                </p>
              </div>
            ) : (
              formData.hizmetBolgeleri.map((hb, idx) => (
                <div
                  key={idx}
                  className="depo-region-item"
                >
                  <div className="flex items-center gap-12">
                    <div className="depo-region-icon-box">
                      <MapPin size={18} />
                    </div>
                    <span className="text-14 font-600 text-primary">
                      {hb.ilAdi || t('il_id_etiket', 'İl ID: {{id}}', { id: hb.ilId })}
                      {hb.ilceAdi && ` > ${hb.ilceAdi}`}
                      {hb.mahalleAdi && ` > ${hb.mahalleAdi}`}
                      {!hb.ilceAdi && !hb.ilId && ` > ${t('tum_bolgeler', 'Tüm Bölgeler')}`}
                      {hb.ilceAdi && !hb.mahalleAdi && !hb.mahalleId && ` > ${t('tum_mahalleler', 'Tüm Mahalleler')}`}
                    </span>
                  </div>
                  <BaseButton
                    type="button"
                    variant="ghost"
                    className="text-danger p-8"
                    icon={<Trash2 size={18} />}
                    title={t('auto_sil', 'Sil')}
                    onClick={() => {
                      const newList = [...formData.hizmetBolgeleri];
                      newList.splice(idx, 1);
                      handleFieldChange('hizmetBolgeleri', newList);
                    }}
                  />
                </div>
              ))
            )}
          </div>
        </div>
      )
    }
  ];

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center text-secondary p-24">
        {t('auto_yukleniyor_4deb', 'Yükleniyor...')}
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <BaseCardPage
        id="depoFormCardPage"
        onSubmit={handleSave}
        icon={<Building2 size={20} />}
        title={effectiveId ? t('depo_lokasyon_karti_duzenle', 'Depo / Lokasyon Kartı Düzenle') : t('yeni_depo_lokasyon_karti', 'Yeni Depo / Lokasyon Kartı')}
        subtitleLeft={t('depo_form_aciklama', 'Depo, mağaza ve şube lokasyon kartı detaylarını yapılandırın.')}
        isSaving={isSaving}
        onSave={handleSave}
        onClose={handleClose}
        tabs={tabs}
        activeTabId={activeTab}
        onTabChange={setActiveTab}
      >
        {activeTab === 'hizmet' && (
          <EkleFloatCircleButton
            onClick={handleOpenHizmetModal}
            position="fixed-bottom-right"
            title={t('yeni_bolge_kurali', 'Yeni Bölge Kuralı')}
          />
        )}
      </BaseCardPage>

      <BasePopup
        isOpen={isHizmetModalOpen}
        onClose={handleCloseHizmetModal}
        title={t('yeni_bolge_kurali', 'Yeni Bölge Kuralı')}
        size="md"
        submitButtonText={t('ekle', 'Ekle')}
        onSave={() => handleAddHizmetRegion(true)}
        extraFooterLeft={
          <BaseButton
            type="button"
            variant="outline"
            icon={<Plus size={16} />}
            text={t('ekle_ve_devam_et', 'Ekle ve Devam Et')}
            onClick={() => handleAddHizmetRegion(false)}
          />
        }
      >
        <div className="depo-region-popup-body">
          <p className="depo-region-popup-hint">
            {t(
              'hizmet_bolgesi_autocomplete_ipucu',
              'Hizmet verilecek il, ilçe veya mahalleyi seçin. Seçimi hangi seviyede bırakırsanız alt bölgelerin tamamı kapsama dahil edilir.'
            )}
          </p>

          <AcikAdresAutocomplete
            key={hizmetPickerKey}
            label={t('hizmet_verilen_adres', 'Hizmet Verilen Adres / Bölge')}
            value={hizmetDraft.adres}
            ilId={hizmetDraft.ilId}
            ilceId={hizmetDraft.ilceId}
            ilAdi={hizmetDraft.ilAdi}
            ilceAdi={hizmetDraft.ilceAdi}
            adresKoyId={hizmetDraft.koyId}
            adresMahalleId={hizmetDraft.mahalleId}
            adresCaddeSokakId={hizmetDraft.caddeSokakId}
            adresDisKapiId={hizmetDraft.disKapiId}
            adresIcKapiId={hizmetDraft.icKapiId}
            rows={2}
            error={hizmetError || undefined}
            placeholder={t('hizmet_bolgesi_adres_placeholder', 'İl, ilçe veya mahalle arayın...')}
            onChange={(text) => {
              setHizmetError(null);
              setHizmetDraft(prev => ({ ...prev, adres: text }));
            }}
            onSelectHierarchy={handleHizmetSelectHierarchy}
          />

          {hizmetDraft.ilId && (
            <div className="depo-region-scope-card">
              <div className="depo-region-icon-box">
                <MapPin size={18} />
              </div>
              <div className="depo-region-scope-meta">
                <span className="depo-region-scope-label">
                  {t('secilen_hizmet_kapsami', 'Seçilen Hizmet Kapsamı')}
                </span>
                <span className="depo-region-scope-value">
                  {hizmetDraft.ilAdi || t('il_id_etiket', 'İl ID: {{id}}', { id: hizmetDraft.ilId })}
                  {hizmetDraft.ilceAdi && ` > ${hizmetDraft.ilceAdi}`}
                  {hizmetDraft.mahalleAdi && ` > ${hizmetDraft.mahalleAdi}`}
                  {!hizmetDraft.ilceId && ` > ${t('tum_bolgeler', 'Tüm Bölgeler')}`}
                  {hizmetDraft.ilceId && !hizmetDraft.mahalleId && ` > ${t('tum_mahalleler', 'Tüm Mahalleler')}`}
                </span>
              </div>
            </div>
          )}
        </div>
      </BasePopup>

      <AlertDialog
        isOpen={alertDialog.isOpen}
        onClose={() => setAlertDialog(prev => ({ ...prev, isOpen: false }))}
        type={alertDialog.type || 'confirm'}
        title={alertDialog.title}
        message={alertDialog.message}
        onConfirm={() => {
          if (alertDialog.onConfirm) alertDialog.onConfirm();
          setAlertDialog(prev => ({ ...prev, isOpen: false }));
        }}
        confirmText={alertDialog.confirmText || t('Evet, Çık', 'Evet, Çık')}
        cancelText={alertDialog.cancelText || t('auto_iptal', 'İptal')}
      />
    </div>
  );
};

export default DepoForm;
