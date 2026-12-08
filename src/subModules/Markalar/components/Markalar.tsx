import React from 'react';
import { MarkaFormPopup } from '@akalin/product_module';
import { BaseCrudPopup } from '@akalin/ui';
import { Check, X, Tags } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export interface MarkalarProps {
  title?: string;
  subtitle?: string;
  showBackButton?: boolean;
  headerSync?: boolean;
  backRoute?: string;
  onBack?: () => void;
}

const Markalar: React.FC<MarkalarProps> = ({
  title,
  subtitle,
  showBackButton,
  headerSync,
  backRoute,
  onBack,
}) => {
  const { t } = useTranslation();

  const columns = [
    { 
      accessor: 'kod', 
      header: t('Kod', 'Kod'), 
      style: { width: '80px' },
      render: (m: any) => (
        <span style={{ background: 'var(--accent-light)', color: 'var(--accent-primary)', padding: '4px 8px', borderRadius: '4px', fontSize: '12px', fontWeight: '600' }}>
          {m.kod}
        </span>
      )
    },
    { accessor: 'ad', header: t('marka_adi', 'Marka Adı'), render: (m: any) => <span style={{ fontWeight: '500', color: 'var(--text-primary)' }}>{m.ad}</span> },
    { 
      accessor: 'aktifMi', 
      header: t('Durum', 'Durum'), 
      align: 'center', 
      style: { width: '100px' },
      render: (m: any) => (
        m.aktifMi 
          ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--success)', fontSize: '12px', background: 'rgba(16, 185, 129, 0.1)', padding: '4px 8px', borderRadius: '12px', fontWeight: '600' }}><Check size={12}/> {t('Aktif', 'Aktif')}</span>
          : <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--danger)', fontSize: '12px', background: 'rgba(239, 68, 68, 0.1)', padding: '4px 8px', borderRadius: '12px', fontWeight: '600' }}><X size={12}/> {t('Pasif', 'Pasif')}</span>
      )
    }
  ];

  const searchableFields = ['kod', 'ad'];

  return (
    <BaseCrudPopup
      icon={<Tags size={24} />}
      title={title || t('Markalar', 'Markalar')}
      subtitle={subtitle || t('Ürün ve hizmetlere ait üretici ve marka tanımlamaları', 'Ürün ve hizmetlere ait üretici ve marka tanımlamaları')}
      apiEndpoint="/api/Markalar"
      columns={columns}
      searchableFields={searchableFields}
      itemNameResolver={(item: any) => item.ad}
      formComponent={MarkaFormPopup}
      modalTitlePrefix={t('Marka', 'Marka')}
      showBackButton={showBackButton}
      headerSync={headerSync}
      backRoute={backRoute}
      onBack={onBack}
    />
  );
};

export default Markalar;
