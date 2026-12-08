/**
 * @akalin/system_settings_module - Ürün ve Hizmet Ayarları Bileşeni (UrunVeHizmetAyarlari.tsx)
 * Markalar, Ürün Grupları, Hizmet Grupları, Birimler ve Özellik Tanımları bölümlerini
 * "Ürün ve Hizmet" üst başlığı altında BaseSystemPage şablonunda sunar.
 */

import React, { useMemo, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams, useNavigate, useParams } from 'react-router-dom';
import { Tags, Layers, Scale, Sliders } from 'lucide-react';
import { BaseSystemPage, SystemSettingModule, useHeaderApi } from '@akalin/ui';
import { Markalar } from '../../Markalar';
import { UrunGruplari } from '../../UrunGruplari';
import { Birimler } from '../../Birimler';
import { OzellikTanimlari } from '../../OzellikTanimlari';

const URUN_VE_HIZMET_ROUTE = '/ayarlar/sistem-ayarlari/UrunVeHizmet';

const isParentModuleId = (value?: string): boolean => {
  if (!value) return false;
  const normalized = value.trim().toLowerCase().replace(/[-_\s]/g, '');
  return normalized === 'urunvehizmet' || normalized === 'urunvehizmetayarlari';
};

const resolveCategoryFromKey = (value?: string | null): string | null => {
  if (!value) return null;
  const normalized = value.trim().toLowerCase().replace(/[-_\s]/g, '');
  if (normalized === 'markalar') return 'markalar';
  if (normalized === 'urungruplari') return 'urun-gruplari';
  if (normalized === 'hizmetgruplari') return 'hizmet-gruplari';
  if (normalized === 'birimler') return 'birimler';
  if (normalized === 'ozelliktanimlari') return 'ozellik-tanimlari';
  return null;
};

const UrunVeHizmetAyarlari: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { moduleId } = useParams<{ moduleId?: string }>();
  const { setHeaderBreadcrumbOptions } = useHeaderApi() || {};

  const queryCategory = searchParams.get('kategori');

  const selectedCategory = useMemo(() => {
    const fromQuery = resolveCategoryFromKey(queryCategory);
    if (fromQuery) return fromQuery;
    return resolveCategoryFromKey(moduleId);
  }, [queryCategory, moduleId]);

  const handleBack = useCallback(() => {
    if (selectedCategory) {
      if (!moduleId || isParentModuleId(moduleId)) {
        setSearchParams({});
      } else {
        navigate(URUN_VE_HIZMET_ROUTE);
      }
    } else {
      navigate('/ayarlar/sistem-ayarlari');
    }
  }, [selectedCategory, moduleId, setSearchParams, navigate]);

  const categoryLabels = useMemo<Record<string, string>>(
    () => ({
      markalar: t('Markalar', 'Markalar'),
      'urun-gruplari': t('Ürün Grupları', 'Ürün Grupları'),
      'hizmet-gruplari': t('Hizmet Grupları', 'Hizmet Grupları'),
      birimler: t('Birimler', 'Birimler'),
      'ozellik-tanimlari': t('Özellik Tanımları', 'Özellik Tanımları'),
    }),
    [t]
  );

  useEffect(() => {
    if (!setHeaderBreadcrumbOptions) return;

    const categoryLabel = selectedCategory ? categoryLabels[selectedCategory] : undefined;
    if (categoryLabel) {
      setHeaderBreadcrumbOptions({
        subTrail: [
          {
            label: t('Ürün ve Hizmet', 'Ürün ve Hizmet'),
            onClick: handleBack,
          },
          {
            label: categoryLabel,
            active: true,
          },
        ],
      });
    } else {
      setHeaderBreadcrumbOptions(null);
    }

    return () => {
      setHeaderBreadcrumbOptions(null);
    };
  }, [selectedCategory, categoryLabels, setHeaderBreadcrumbOptions, handleBack, t]);

  const handleModuleClick = useCallback(
    (id: string) => {
      if (moduleId && !isParentModuleId(moduleId)) {
        navigate(`${URUN_VE_HIZMET_ROUTE}?kategori=${id}`);
      } else {
        setSearchParams({ kategori: id });
      }
    },
    [moduleId, navigate, setSearchParams]
  );

  const modules: SystemSettingModule[] = useMemo(
    () => [
      {
        id: 'markalar',
        name: t('Markalar', 'Markalar'),
        desc: t(
          'Ürün ve hizmetlere ait üretici ve marka tanımlamaları',
          'Ürün ve hizmetlere ait üretici ve marka tanımlamaları'
        ),
        icon: <Tags size={24} />,
        hideHeader: true,
        hasOwnLayout: true,
        component: (
          <Markalar
            showBackButton={false}
            headerSync={false}
            backRoute={URUN_VE_HIZMET_ROUTE}
            onBack={handleBack}
          />
        ),
      },
      {
        id: 'urun-gruplari',
        name: t('Ürün Grupları', 'Ürün Grupları'),
        desc: t(
          'Ürün kategorileri ve hiyerarşik ürün grup ağacı yönetimi',
          'Ürün kategorileri ve hiyerarşik ürün grup ağacı yönetimi'
        ),
        icon: <Layers size={24} />,
        hideHeader: true,
        hasOwnLayout: true,
        component: (
          <UrunGruplari
            tur={1}
            showBackButton={false}
            headerSync={false}
            backRoute={URUN_VE_HIZMET_ROUTE}
            onBack={handleBack}
          />
        ),
      },
      {
        id: 'hizmet-gruplari',
        name: t('Hizmet Grupları', 'Hizmet Grupları'),
        desc: t(
          'Hizmet kategorileri ve hizmet grup ağacı yönetimi',
          'Hizmet kategorileri ve hizmet grup ağacı yönetimi'
        ),
        icon: <Layers size={24} />,
        hideHeader: true,
        hasOwnLayout: true,
        component: (
          <UrunGruplari
            tur={2}
            showBackButton={false}
            headerSync={false}
            backRoute={URUN_VE_HIZMET_ROUTE}
            onBack={handleBack}
          />
        ),
      },
      {
        id: 'birimler',
        name: t('Birimler', 'Birimler'),
        desc: t(
          'Adet, kg, metre gibi temel ölçü birimleri ve çevrim oranları',
          'Adet, kg, metre gibi temel ölçü birimleri ve çevrim oranları'
        ),
        icon: <Scale size={24} />,
        hideHeader: true,
        hasOwnLayout: true,
        component: (
          <Birimler
            showBackButton={false}
            headerSync={false}
            backRoute={URUN_VE_HIZMET_ROUTE}
            onBack={handleBack}
          />
        ),
      },
      {
        id: 'ozellik-tanimlari',
        name: t('Özellik Tanımları', 'Özellik Tanımları'),
        desc: t(
          'Ürün ve hizmetlere özel dinamik varyant ve nitelik tanımları',
          'Ürün ve hizmetlere özel dinamik varyant ve nitelik tanımları'
        ),
        icon: <Sliders size={24} />,
        hideHeader: true,
        hasOwnLayout: true,
        component: (
          <OzellikTanimlari
            showBackButton={false}
            headerSync={false}
            backRoute={URUN_VE_HIZMET_ROUTE}
            onBack={handleBack}
          />
        ),
      },
    ],
    [t, handleBack]
  );

  return (
    <BaseSystemPage
      title={t('Ürün ve Hizmet', 'Ürün ve Hizmet')}
      subtitle={t(
        'Markalar, ürün ve hizmet grupları, ölçü birimleri ve özellik tanımları',
        'Markalar, ürün ve hizmet grupları, ölçü birimleri ve özellik tanımları'
      )}
      baseRoute={URUN_VE_HIZMET_ROUTE}
      backRoute="/ayarlar/sistem-ayarlari"
      modules={modules}
      selectedModuleId={selectedCategory}
      onModuleClick={handleModuleClick}
      onBack={handleBack}
      showBackButton={true}
    />
  );
};

export default UrunVeHizmetAyarlari;
