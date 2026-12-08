/**
 * Webakus ERP - Depo ve Şube Tanımlama Formu (DepoForm).
 * Depo, şube ve mağaza kartlarının genel bilgilerini, adreslerini,
 * sorumlu personellerini ve hizmet bölgelerini yönetir.
 * PersonelForm / CariForm ile aynı BaseCardPage ve CSS class mimarisini kullanır.
 */

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import axios from 'axios';
import { Building2, MapPin, Map as MapIcon, Pencil, Trash2, Store, Package } from 'lucide-react';
import {
  BaseCardPage,
  BaseInput,
  BaseDropdownSecici,
  PhoneInput,
  AcikAdresAutocomplete,
  EMPTY_ACIK_ADRES_BOLGE,
  buildBolgeOzet,
  type AcikAdresHierarchyPatch,
  type AcikAdresBolgeValue,
  BaseSwitch,
  BaseButton,
  EkleFloatCircleButton,
  FieldError,
  SpreadsheetGrid,
  UrunGrupSecici,
  useHeaderApi,
  AlertDialog
} from '@akalin/ui';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { depolarService } from '@akalin/warehouse_module';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { useMetadata } from '../../../context/MetadataContext';
import {
  isReyonRowEmpty,
  validateDepoField,
  validateDepoForm,
  type DepoFormData,
  type DepoReyonuFormItem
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

const normalizeId = (val: unknown): string | number | null => {
  if (val === '' || val === undefined || val === null) return null;
  return val as string | number;
};

interface HizmetBolgeRow {
  _uid: string;
  bolge: AcikAdresBolgeValue;
}

const normalizeReyonlar = (list: any[]) =>
  (list || [])
    .filter((r) => Boolean(r) && !isReyonRowEmpty(r))
    .map((r, idx) => ({
      id: r.id ? Number(r.id) : 0,
      ad: String(r.ad || '').trim(),
      urunGrubuIds: Array.isArray(r.urunGrubuIds)
        ? Array.from(new Set(r.urunGrubuIds.map(Number).filter((n: number) => !isNaN(n) && n > 0))).sort((a: number, b: number) => a - b)
        : [],
      konum: r.konum !== null && r.konum !== undefined && r.konum !== '' ? Number(r.konum) : null,
      kat: r.kat !== null && r.kat !== undefined && r.kat !== '' ? Number(r.kat) : null,
      bolge: String(r.bolge || '').trim(),
      siraNo: r.siraNo ? Number(r.siraNo) : idx + 1
    }));

const createEmptyReyonRow = (): DepoReyonuFormItem => ({
  id: 0,
  _uid: `reyon-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  ad: '',
  urunGrubuIds: [],
  konum: null,
  kat: null,
  bolge: ''
});

const normalizeHizmetBolgeleri = (list: any[]) =>
  (list || [])
    .filter((hb) => Boolean(hb))
    .map((hb) => ({
      ilId: hb.ilId ? Number(hb.ilId) : null,
      ilceId: hb.ilceId ? Number(hb.ilceId) : null,
      mahalleId: hb.mahalleId ? Number(hb.mahalleId) : null,
      caddeSokakId: hb.caddeSokakId ? Number(hb.caddeSokakId) : null
    }));

const groupHizmetBolgeleriToRows = (list: any[]): HizmetBolgeRow[] => {
  if (!Array.isArray(list) || list.length === 0) return [];
  const groups = new Map<string, AcikAdresBolgeValue>();

  for (const hb of list) {
    if (!hb) continue;
    if (!hb.ilId) {
      groups.set('tum:iller', {
        ...EMPTY_ACIK_ADRES_BOLGE,
        tumIller: true
      });
      continue;
    }

    const ilId = Number(hb.ilId);
    const ilAdi = hb.ilAdi || `#${ilId}`;
    const ilceId = hb.ilceId ? Number(hb.ilceId) : null;
    const ilceAdi = hb.ilceAdi || (ilceId ? `#${ilceId}` : '');
    const mahalleId = hb.mahalleId ? Number(hb.mahalleId) : null;
    const mahalleAdi = hb.mahalleAdi || (mahalleId ? `#${mahalleId}` : '');
    const caddeSokakId = hb.caddeSokakId ? Number(hb.caddeSokakId) : null;
    const caddeSokakAdi = hb.caddeSokakAdi || (caddeSokakId ? `#${caddeSokakId}` : '');

    let groupKey = 'il:root';
    if (caddeSokakId && mahalleId && ilceId) {
      groupKey = `cad:${ilId}:${ilceId}:${mahalleId}`;
    } else if (mahalleId && ilceId) {
      groupKey = `mah:${ilId}:${ilceId}`;
    } else if (ilceId) {
      groupKey = `ilce:${ilId}`;
    }

    if (!groups.has(groupKey)) {
      groups.set(groupKey, {
        ...EMPTY_ACIK_ADRES_BOLGE
      });
    }

    const g = groups.get(groupKey)!;
    if (!g.iller.some((x) => x.id === ilId)) {
      g.iller.push({ id: ilId, ad: ilAdi });
    }
    if (ilceId && !g.ilceler.some((x) => x.id === ilceId)) {
      g.ilceler.push({ id: ilceId, ad: ilceAdi });
    }
    if (mahalleId && !g.mahalleler.some((x) => x.id === mahalleId)) {
      g.mahalleler.push({ id: mahalleId, ad: mahalleAdi });
    }
    if (caddeSokakId && !g.caddeSokaklar.some((x) => x.id === caddeSokakId)) {
      g.caddeSokaklar.push({ id: caddeSokakId, ad: caddeSokakAdi });
    }
  }

  return Array.from(groups.entries()).map(([key, rawBolge], idx) => {
    const bolge: AcikAdresBolgeValue = { ...rawBolge };
    if (!bolge.tumIller) {
      if (bolge.iller.length === 1 && bolge.ilceler.length === 0) {
        bolge.tumIlceler = true;
      } else if (bolge.iller.length === 1 && bolge.ilceler.length === 1 && bolge.mahalleler.length === 0) {
        bolge.tumMahalleler = true;
      } else if (
        bolge.iller.length === 1 &&
        bolge.ilceler.length === 1 &&
        bolge.mahalleler.length === 1 &&
        bolge.caddeSokaklar.length === 0
      ) {
        bolge.tumCaddeSokaklar = true;
      }
    }
    return {
      _uid: `hb-grp-${key}-${idx}`,
      bolge: {
        ...bolge,
        ozet: buildBolgeOzet(bolge)
      }
    };
  });
};

const flattenHizmetRowsToBolgeler = (rows: HizmetBolgeRow[], includeNames: boolean): any[] => {
  const result: any[] = [];
  const seen = new Set<string>();

  const pushUnique = (item: any) => {
    const key = `${item.ilId ?? ''}:${item.ilceId ?? ''}:${item.mahalleId ?? ''}:${item.caddeSokakId ?? ''}`;
    if (seen.has(key)) return;
    seen.add(key);
    result.push(item);
  };

  for (const row of rows) {
    const b = row.bolge;
    if (!b) continue;

    if (b.tumIller) {
      pushUnique({
        ilId: null,
        ilceId: null,
        mahalleId: null,
        caddeSokakId: null,
        ...(includeNames ? { ilAdi: 'Tüm İller' } : {})
      });
      continue;
    }

    if (!b.iller || b.iller.length === 0) continue;

    if (b.iller.length === 1) {
      const il = b.iller[0];
      if (b.tumIlceler || b.ilceler.length === 0) {
        pushUnique({
          ilId: il.id,
          ilceId: null,
          mahalleId: null,
          caddeSokakId: null,
          ...(includeNames ? { ilAdi: il.ad } : {})
        });
      } else if (b.ilceler.length === 1) {
        const ilce = b.ilceler[0];
        if (b.tumMahalleler || b.mahalleler.length === 0) {
          pushUnique({
            ilId: il.id,
            ilceId: ilce.id,
            mahalleId: null,
            caddeSokakId: null,
            ...(includeNames ? { ilAdi: il.ad, ilceAdi: ilce.ad } : {})
          });
        } else if (b.mahalleler.length === 1) {
          const mah = b.mahalleler[0];
          if (b.tumCaddeSokaklar || b.caddeSokaklar.length === 0) {
            pushUnique({
              ilId: il.id,
              ilceId: ilce.id,
              mahalleId: mah.id,
              caddeSokakId: null,
              ...(includeNames ? { ilAdi: il.ad, ilceAdi: ilce.ad, mahalleAdi: mah.ad } : {})
            });
          } else {
            for (const cad of b.caddeSokaklar) {
              pushUnique({
                ilId: il.id,
                ilceId: ilce.id,
                mahalleId: mah.id,
                caddeSokakId: cad.id,
                ...(includeNames
                  ? { ilAdi: il.ad, ilceAdi: ilce.ad, mahalleAdi: mah.ad, caddeSokakAdi: cad.ad }
                  : {})
              });
            }
          }
        } else {
          for (const mah of b.mahalleler) {
            pushUnique({
              ilId: il.id,
              ilceId: ilce.id,
              mahalleId: mah.id,
              caddeSokakId: null,
              ...(includeNames ? { ilAdi: il.ad, ilceAdi: ilce.ad, mahalleAdi: mah.ad } : {})
            });
          }
        }
      } else {
        for (const ilce of b.ilceler) {
          pushUnique({
            ilId: il.id,
            ilceId: ilce.id,
            mahalleId: null,
            caddeSokakId: null,
            ...(includeNames ? { ilAdi: il.ad, ilceAdi: ilce.ad } : {})
          });
        }
      }
    } else {
      for (const il of b.iller) {
        pushUnique({
          ilId: il.id,
          ilceId: null,
          mahalleId: null,
          caddeSokakId: null,
          ...(includeNames ? { ilAdi: il.ad } : {})
        });
      }
    }
  }

  return result;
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
  const { enums } = useMetadata();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const routeState = (location.state as any) || {};

  const isRouteId = !inMemoryMode && !!(id && id !== 'yeni' && !isNaN(Number(id)));
  const effectiveId = initialData?.id || (isRouteId ? Number(id) : null);
  const returnTo = customReturnTo || routeState?.returnTo || '/ayarlar/sistem-ayarlari/DepolarVeSubeler';

  const [loading, setLoading] = useState(isRouteId && !initialData && !routeState?.item);
  const [activeTab, setActiveTab] = useState<string | number>(() => {
    const tabParam = new URLSearchParams(location.search).get('tab');
    return tabParam || routeState?.activeTabId || 'genel';
  });
  const [isSaving, setIsSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [urunGruplari, setUrunGruplari] = useState<any[]>([]);
  const [createdBolgeler, setCreatedBolgeler] = useState<string[]>([]);
  const urunGruplariLoadedRef = useRef(false);
  const regionListRef = useRef<HTMLDivElement>(null);
  const reyonGridWrapperRef = useRef<HTMLDivElement>(null);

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
    hizmetBolgeleri: [],
    reyonlar: []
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
      hizmetBolgeleri: Array.isArray(src.hizmetBolgeleri) ? src.hizmetBolgeleri : [],
      reyonlar: Array.isArray(src.reyonlar)
        ? src.reyonlar.map((r: any, idx: number) => ({
            id: r.id ? Number(r.id) : 0,
            _uid: r._uid || `reyon-${r.id || 'new'}-${idx}`,
            ad: r.ad || '',
            urunGrubuIds: Array.isArray(r.urunGrubuIds)
              ? r.urunGrubuIds.map(Number).filter((n: number) => !isNaN(n) && n > 0)
              : [],
            konum: r.konum !== null && r.konum !== undefined && r.konum !== '' ? Number(r.konum) : null,
            kat: r.kat !== null && r.kat !== undefined && r.kat !== '' ? Number(r.kat) : null,
            bolge: r.bolge || '',
            siraNo: r.siraNo ?? idx + 1
          }))
        : []
    };
  };

  const [formData, setFormData] = useState<DepoFormData>(() => {
    if (initialData) return mergeWithDefaults(initialData);
    if (routeState?.item) return mergeWithDefaults(routeState.item);
    return { ...defaultState };
  });
  const [originalData, setOriginalData] = useState<DepoFormData>(() => ({ ...formData }));
  const [hizmetRows, setHizmetRows] = useState<HizmetBolgeRow[]>(() =>
    groupHizmetBolgeleriToRows(formData.hizmetBolgeleri)
  );
  const [editingRegionUid, setEditingRegionUid] = useState<string | null>(null);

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
          setHizmetRows(groupHizmetBolgeleriToRows(loaded.hizmetBolgeleri));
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
      setHizmetRows(groupHizmetBolgeleriToRows(merged.hizmetBolgeleri));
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

  useEffect(() => {
    if (!loading && formData.tur !== 2 && activeTab === 'reyonlar') {
      setActiveTab('genel');
    }
  }, [loading, formData.tur, activeTab]);

  useEffect(() => {
    if (formData.tur !== 2 || urunGruplariLoadedRef.current) return;
    urunGruplariLoadedRef.current = true;
    let cancelled = false;
    axios.get('/api/UrunVeHizmetGruplari', { params: { tur: 1 } })
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res.data) ? res.data : [];
        setUrunGruplari(list);
      })
      .catch(() => {
        urunGruplariLoadedRef.current = false;
      });
    return () => {
      cancelled = true;
    };
  }, [formData.tur]);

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
    JSON.stringify(normalizeHizmetBolgeleri(flattenHizmetRowsToBolgeler(hizmetRows, false))) !==
      JSON.stringify(normalizeHizmetBolgeleri(originalData.hizmetBolgeleri)) ||
    JSON.stringify(formData.tur === 2 ? normalizeReyonlar(formData.reyonlar) : []) !==
      JSON.stringify(originalData.tur === 2 ? normalizeReyonlar(originalData.reyonlar) : []);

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
      if (validationErrors.kod || validationErrors.ad) {
        setActiveTab('genel');
      } else if (validationErrors.reyonlar) {
        setActiveTab('reyonlar');
      }
      toast.error(validationErrors.reyonlar || t('auto_zorunlu_alanlari_doldurunuz', 'Lütfen zorunlu alanları doldurunuz.'));
      return;
    }

    const cleanRegions = flattenHizmetRowsToBolgeler(hizmetRows, inMemoryMode);
    const cleanReyonlar = formData.tur === 2
      ? (formData.reyonlar || [])
          .filter(r => !isReyonRowEmpty(r))
          .map((r, idx) => ({
            id: r.id ? Number(r.id) : 0,
            ad: (r.ad || '').trim(),
            urunGrubuIds: Array.isArray(r.urunGrubuIds)
              ? Array.from(new Set(r.urunGrubuIds.map(Number).filter(n => !isNaN(n) && n > 0)))
              : [],
            konum: r.konum !== null && r.konum !== undefined ? Number(r.konum) : null,
            kat: r.kat !== null && r.kat !== undefined ? Number(r.kat) : null,
            bolge: (r.bolge || '').trim() || null,
            siraNo: idx + 1
          }))
      : [];

    const payload: any = { ...formData, hizmetBolgeleri: cleanRegions, reyonlar: cleanReyonlar };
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

  const focusRegionInput = (idx: number) => {
    requestAnimationFrame(() => {
      const targetRow = regionListRef.current?.querySelector(`[data-hizmet-index="${idx}"]`);
      const textarea = targetRow?.querySelector('textarea') as HTMLTextAreaElement | null;
      if (textarea) {
        textarea.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        textarea.focus();
      }
    });
  };

  const handleAddEmptyHizmetRegion = () => {
    const newUid = `hb-new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const nextIndex = hizmetRows.length;
    setHizmetRows(prev => [
      ...prev,
      {
        _uid: newUid,
        bolge: { ...EMPTY_ACIK_ADRES_BOLGE }
      }
    ]);
    setEditingRegionUid(newUid);
    focusRegionInput(nextIndex);
  };

  const handleStartEditRegion = (uid: string, idx: number) => {
    setEditingRegionUid(uid);
    focusRegionInput(idx);
  };

  const handleRegionBolgeChange = (idx: number, nextBolge: AcikAdresBolgeValue) => {
    setHizmetRows(prev => {
      const updated = [...prev];
      if (!updated[idx]) return prev;
      updated[idx] = { ...updated[idx], bolge: nextBolge };
      const flattened = flattenHizmetRowsToBolgeler(updated, true);
      setFormData(fd => ({ ...fd, hizmetBolgeleri: flattened }));
      return updated;
    });
  };

  const handleRemoveRegionRow = (idx: number) => {
    const removedUid = hizmetRows[idx]?._uid;
    if (removedUid && editingRegionUid === removedUid) {
      setEditingRegionUid(null);
    }
    setHizmetRows(prev => {
      const updated = [...prev];
      updated.splice(idx, 1);
      const flattened = flattenHizmetRowsToBolgeler(updated, true);
      setFormData(fd => ({ ...fd, hizmetBolgeleri: flattened }));
      return updated;
    });
  };

  const reyonKonumOptions = useMemo(() => {
    const apiList = enums?.ReyonKonumu;
    if (Array.isArray(apiList) && apiList.length > 0) {
      return apiList.map((e: any) => ({
        id: Number(e.value),
        label: String(t(`reyon_konum_${String(e.name || e.value).toLowerCase()}`, String(e.label || ''))),
        rawValue: e
      }));
    }
    return [
      { id: 1, label: String(t('reyon_konum_sol', 'Sol')) },
      { id: 4, label: String(t('reyon_konum_ortasol', 'Orta Sol')) },
      { id: 2, label: String(t('reyon_konum_orta', 'Orta')) },
      { id: 5, label: String(t('reyon_konum_ortasag', 'Orta Sağ')) },
      { id: 3, label: String(t('reyon_konum_sag', 'Sağ')) }
    ];
  }, [enums?.ReyonKonumu, t]);

  const urunGrubuLabelMap = useMemo(() => {
    const map = new Map<number, string>();
    urunGruplari.forEach((g: any) => {
      if (g?.id) map.set(Number(g.id), String(g.ad || g.Ad || `#${g.id}`));
    });
    return map;
  }, [urunGruplari]);

  const bolgeOptions = useMemo(() => {
    const set = new Set<string>();
    createdBolgeler.forEach((b) => {
      const trimmed = b.trim();
      if (trimmed) set.add(trimmed);
    });
    (formData.reyonlar || []).forEach((r) => {
      const trimmed = String(r.bolge || '').trim();
      if (trimmed) set.add(trimmed);
    });
    return Array.from(set)
      .sort((a, b) => a.localeCompare(b, 'tr'))
      .map((b) => ({ id: b, label: b }));
  }, [formData.reyonlar, createdBolgeler]);

  const getKatOptionsForRow = useCallback((currentKat: number | null | undefined) => {
    const base = [
      { id: '0', label: t('tek_kat', 'Tek Kat') },
      ...Array.from({ length: 20 }, (_, i) => ({
        id: String(i + 1),
        label: String(i + 1)
      }))
    ];
    if (currentKat !== null && currentKat !== undefined && currentKat > 20) {
      base.push({ id: String(currentKat), label: String(currentKat) });
    }
    return base;
  }, [t]);

  const focusReyonNameInput = useCallback((rowIdx: number) => {
    setTimeout(() => {
      const input = reyonGridWrapperRef.current?.querySelector(
        `tbody tr[data-row-index="${rowIdx}"] td[data-col-id="ad"] input`
      ) as HTMLInputElement | null;
      if (input) {
        input.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        input.focus();
      }
    }, 40);
  }, []);

  const handleAddReyonRow = useCallback(() => {
    const currentList = formData.reyonlar || [];
    const emptyIdx = currentList.findIndex(r => isReyonRowEmpty(r));
    if (emptyIdx !== -1) {
      focusReyonNameInput(emptyIdx);
      return;
    }
    const nextIdx = currentList.length;
    setFormData(prev => ({
      ...prev,
      reyonlar: [...(prev.reyonlar || []), createEmptyReyonRow()]
    }));
    focusReyonNameInput(nextIdx);
  }, [formData.reyonlar, focusReyonNameInput]);

  const handleRemoveReyonRow = useCallback((idx: number) => {
    setFormData(prev => {
      const next = [...(prev.reyonlar || [])];
      next.splice(idx, 1);
      return { ...prev, reyonlar: next };
    });
  }, []);

  const handleOpenReyonUrunleri = useCallback((row: DepoReyonuFormItem) => {
    if (!effectiveId || !row?.id || Number(row.id) <= 0) {
      toast(t('reyon_urunleri_once_kaydedin', 'Reyon ürünlerini tanımlamak için önce kartı kaydedin.'));
      return;
    }
    navigate(`/ayarlar/depolar/${effectiveId}/reyonlar/${row.id}/urunler`, {
      state: {
        returnTo: location.pathname + location.search,
        reyon: row,
        currentFormData: formData,
        activeTabId: 'reyonlar'
      }
    });
  }, [effectiveId, formData, location.pathname, location.search, navigate, t]);

  const reyonRowActions = useCallback((_row: DepoReyonuFormItem, _idx: number) => [
    {
      icon: <Package size={16} />,
      label: String(t('reyon_urunleri', 'Reyon Ürünleri')),
      onClick: (r: DepoReyonuFormItem) => handleOpenReyonUrunleri(r)
    },
    {
      icon: <Trash2 size={16} />,
      danger: true,
      label: String(t('Satırı Sil', 'Satırı Sil')),
      onClick: (_r: DepoReyonuFormItem, idx: number) => handleRemoveReyonRow(idx)
    }
  ], [handleOpenReyonUrunleri, handleRemoveReyonRow, t]);

  const handleReyonChange = useCallback((idx: number, field: keyof DepoReyonuFormItem, value: any) => {
    setFormData(prev => {
      const next = [...(prev.reyonlar || [])];
      if (!next[idx]) return prev;
      next[idx] = { ...next[idx], [field]: value };
      return { ...prev, reyonlar: next };
    });
    if (errors.reyonlar) {
      setErrors(prev => {
        const next = { ...prev };
        delete next.reyonlar;
        return next;
      });
    }
  }, [errors.reyonlar]);

  const reyonColumns = useMemo(() => [
    {
      id: 'siraNo',
      header: '#',
      width: 45,
      align: 'center' as const,
      render: (_row: DepoReyonuFormItem, index: number) => (
        <div className="flex items-center justify-center h-full text-secondary font-medium text-xs">
          {index + 1}
        </div>
      )
    },
    {
      id: 'ad',
      header: `${t('reyon_ismi', 'Reyon İsmi')} *`,
      width: 210,
      isInvalid: (row: DepoReyonuFormItem) =>
        Boolean(errors.reyonlar && !isReyonRowEmpty(row) && !String(row.ad || '').trim()),
      render: (row: DepoReyonuFormItem, index: number) => (
        <BaseInput
          type="text"
          value={row.ad || ''}
          onChange={(e) => handleReyonChange(index, 'ad', e.target.value)}
          placeholder={t('reyon_ismi_ornek', 'Örn: Kadın Giyim')}
          inputClassName="spreadsheet-cell-input"
          error={Boolean(errors.reyonlar && !isReyonRowEmpty(row) && !String(row.ad || '').trim())}
        />
      )
    },
    {
      id: 'urunGrubuIds',
      header: t('reyon_urun_gruplari', 'Ürün Grupları'),
      width: 270,
      render: (row: DepoReyonuFormItem, index: number) => (
        <div className="spreadsheet-cell-dropdown">
          <UrunGrupSecici
            multiple={true}
            variant="grid"
            tur={1}
            groups={urunGruplari}
            value={row.urunGrubuIds || []}
            onChange={(selectedIds) => {
              const ids = Array.isArray(selectedIds)
                ? selectedIds.map(Number).filter(n => !isNaN(n) && n > 0)
                : [];
              handleReyonChange(index, 'urunGrubuIds', ids);
            }}
            placeholder={String(t('reyon_urun_gruplari_seciniz', 'Ürün grubu seçiniz...'))}
            clearable={true}
          />
        </div>
      )
    },
    {
      id: 'konum',
      header: t('reyon_konumu', 'Konum'),
      width: 140,
      render: (row: DepoReyonuFormItem, index: number) => (
        <div className="spreadsheet-cell-dropdown">
          <BaseDropdownSecici
            value={row.konum ?? ''}
            onChange={(val) => handleReyonChange(index, 'konum', val ? Number(val) : null)}
            options={reyonKonumOptions}
            placeholder={t('seciniz', 'Seçiniz...')}
            clearable={true}
            autoFocusNext={false}
          />
        </div>
      )
    },
    {
      id: 'kat',
      header: t('reyon_kati', 'Kat'),
      width: 140,
      render: (row: DepoReyonuFormItem, index: number) => (
        <div className="spreadsheet-cell-dropdown">
          <BaseDropdownSecici
            value={row.kat !== null && row.kat !== undefined ? String(row.kat) : ''}
            onChange={(val) =>
              handleReyonChange(
                index,
                'kat',
                val !== null && val !== undefined && val !== '' ? Number(val) : null
              )
            }
            options={getKatOptionsForRow(row.kat)}
            placeholder={t('reyon_kat_seciniz', 'Kat seçiniz...')}
            clearable={true}
            autoFocusNext={false}
          />
        </div>
      )
    },
    {
      id: 'bolge',
      header: t('reyon_bolgesi', 'Bölge'),
      width: '100%',
      isLastFocusable: true,
      render: (row: DepoReyonuFormItem, index: number) => (
        <div className="spreadsheet-cell-dropdown">
          <BaseDropdownSecici
            value={row.bolge || ''}
            onChange={(val) => handleReyonChange(index, 'bolge', val ? String(val) : '')}
            options={bolgeOptions}
            onCreateOption={(text) => {
              const trimmed = text.trim();
              if (!trimmed) return;
              setCreatedBolgeler((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
              handleReyonChange(index, 'bolge', trimmed);
            }}
            createOptionLabel={(text) => String(t('reyon_bolge_olustur', '"{{text}}" ekle', { text }))}
            createOptionActionLabel={String(t('reyon_yeni_bolge_yaz', 'Yeni bölge yaz...'))}
            createOptionPlaceholder={String(t('reyon_bolge_ornek', 'Örn: Giriş Bölümü, Asma Tavan Üstü'))}
            placeholder={String(t('reyon_bolge_ornek', 'Örn: Giriş Bölümü, Asma Tavan Üstü'))}
            emptyMessage={String(t('reyon_bolge_bos', 'Bölge adı yazıp Enter\'a basın'))}
            clearable={true}
            autoFocusNext={false}
          />
        </div>
      )
    }
  ], [t, errors.reyonlar, handleReyonChange, urunGruplari, reyonKonumOptions, getKatOptionsForRow, bolgeOptions]);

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
    ...(formData.tur === 2
      ? [{
          id: 'reyonlar',
          label: t('reyonlar', 'Reyonlar'),
          icon: <Store size={18} />,
          content: (
            <div className="dynamic-form-fields-container flex flex-col gap-16 depo-reyonlar-tab">
              <div>
                <h4 className="m-0 mb-4 text-15 font-700 text-primary">
                  {t('magaza_reyonlari', 'Mağaza Reyonları')}
                </h4>
                <p className="m-0 text-13 text-secondary">
                  {t('magaza_reyonlari_aciklama', 'Mağaza içerisindeki reyonları, sergilenen ürün gruplarını, konum, kat ve bölge bilgilerini tanımlayın.')}
                </p>
              </div>

              {errors.reyonlar && (
                <FieldError error={errors.reyonlar} />
              )}

              <div ref={reyonGridWrapperRef} className="depo-reyonlar-grid-wrapper">
                <SpreadsheetGrid
                  columns={reyonColumns}
                  data={formData.reyonlar || []}
                  onAddRow={handleAddReyonRow}
                  onRemoveRow={handleRemoveReyonRow}
                  rowActions={reyonRowActions}
                  autoAddRow={true}
                  autoAddRowWhenEmpty={false}
                  maxOneEmptyRow={true}
                  useFloatAddButton={true}
                  isEmptyRow={isReyonRowEmpty}
                  newRowFocusColId="ad"
                  preferenceKey="DepoFormReyonlarGrid"
                  error={errors.reyonlar}
                  isInvalid={Boolean(errors.reyonlar)}
                  mobileCardRender={(row: DepoReyonuFormItem) => {
                    const konumLabel = reyonKonumOptions.find(k => Number(k.id) === Number(row.konum))?.label;
                    const katLabel = row.kat !== null && row.kat !== undefined
                      ? (Number(row.kat) === 0 ? t('tek_kat', 'Tek Kat') : `${row.kat}`)
                      : null;
                    const groupLabels = (row.urunGrubuIds || [])
                      .map(gid => urunGrubuLabelMap.get(Number(gid)))
                      .filter(Boolean);
                    return (
                      <div className="flex flex-col gap-6 p-4">
                        <div className="font-600 text-primary">
                          {row.ad || t('yeni_reyon', 'Yeni Reyon')}
                        </div>
                        {groupLabels.length > 0 && (
                          <div className="text-12 text-secondary">
                            {groupLabels.join(', ')}
                          </div>
                        )}
                        <div className="flex flex-wrap gap-8 text-12 text-secondary">
                          {konumLabel && <span>{konumLabel}</span>}
                          {katLabel && <span>{katLabel}</span>}
                          {row.bolge && <span>{row.bolge}</span>}
                        </div>
                      </div>
                    );
                  }}
                />
              </div>
            </div>
          )
        }]
      : []),
    {
      id: 'hizmet',
      label: t('auto_hizmet_bolgeleri_dag_00dd', 'Hizmet Bölgeleri (Dağıtım Ağı)'),
      icon: <MapIcon size={18} />,
      content: (
        <div className={`dynamic-form-fields-container flex flex-col gap-20 ${hizmetRows.length > 0 ? 'depo-regions-tab' : ''}`}>
          <div>
            <h4 className="m-0 mb-4 text-15 font-700 text-primary">
              {t('auto_dagitim_hizmet_aglar_a7cc', 'Dağıtım & Hizmet Ağları')}
            </h4>
            <p className="m-0 text-13 text-secondary">
              {t('hizmet_bolgeleri_aciklama', 'Bu lokasyonun hizmet verdiği adres sınırlarını belirleyin.')}
            </p>
          </div>

          <div ref={regionListRef} className="depo-regions-list">
            {hizmetRows.length === 0 ? (
              <div className="depo-regions-empty-center">
                <MapIcon size={40} className="text-secondary opacity-40 mb-8" />
                <h5 className="m-0 text-14 font-600 text-primary">
                  {t('auto_henuz_bir_kural_ekle_61f9', 'Henüz bir bölge kuralı eklenmemiş')}
                </h5>
                <p className="m-0 text-13 text-secondary">
                  {t('auto_liste_bossa_tum_bolg_cb3b', 'Liste boş ise tüm bölgelere teslimat/hizmet verilebilir.')}
                </p>
              </div>
            ) : (
              hizmetRows.map((row, idx) => {
                const b = row.bolge;
                const ozetText = b.ozet || buildBolgeOzet(b);
                const isRowEditing = editingRegionUid === row._uid;
                return (
                  <div
                    key={row._uid}
                    data-hizmet-index={idx}
                    className={`depo-region-item ${isRowEditing ? 'depo-region-item-editable' : ''}`}
                  >
                    <div className="depo-region-item-header">
                      <div className="flex items-center gap-12 min-w-0">
                        <div className="depo-region-icon-box">
                          <MapPin size={18} />
                        </div>
                        <span className="text-14 font-600 text-primary truncate">
                          {ozetText || t('yeni_hizmet_bolgesi', 'Yeni Hizmet Bölgesi')}
                        </span>
                      </div>
                      <div className="flex items-center gap-4 shrink-0">
                        {!isRowEditing && (
                          <BaseButton
                            type="button"
                            variant="ghost"
                            className="text-secondary p-8"
                            icon={<Pencil size={16} />}
                            title={t('auto_duzenle', 'Düzenle')}
                            onClick={() => handleStartEditRegion(row._uid, idx)}
                          />
                        )}
                        <BaseButton
                          type="button"
                          variant="ghost"
                          className="text-danger p-8"
                          icon={<Trash2 size={18} />}
                          title={t('auto_sil', 'Sil')}
                          onClick={() => handleRemoveRegionRow(idx)}
                        />
                      </div>
                    </div>

                    {isRowEditing && (
                      <AcikAdresAutocomplete
                        adresModu="bolge"
                        displayMode="edit"
                        bolgeValue={b}
                        onBolgeChange={(nextBolge) => handleRegionBolgeChange(idx, nextBolge)}
                        onComplete={() => setEditingRegionUid(prev => (prev === row._uid ? null : prev))}
                        rows={2}
                      />
                    )}
                  </div>
                );
              })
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
        onTabChange={(nextTab) => {
          setActiveTab(nextTab);
          const params = new URLSearchParams(location.search);
          params.set('tab', String(nextTab));
          navigate({ pathname: location.pathname, search: params.toString() }, { replace: true, state: location.state });
        }}
      >
        {activeTab === 'hizmet' && (
          <EkleFloatCircleButton
            onClick={handleAddEmptyHizmetRegion}
            position="fixed-bottom-right"
            title={t('yeni_bolge_kurali', 'Yeni Bölge Kuralı')}
          />
        )}
      </BaseCardPage>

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
