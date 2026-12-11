/* System Identification */
// let serverUrl = 'https://lovatohellas.herokuapp.com/';
let serverUrl = 'http://localhost:1917/';
const baseUrl = location.origin;
const mapUrl = '/stores';
const urlYears = serverUrl + 'vehicleDB/get/years';
const urlModels = serverUrl + 'vehicleDB/get/models';
const urlDescriptions = serverUrl + 'vehicleDB/get/descriptions';
const urlFuelPrices = serverUrl + 'fuelPrices';
let downloadSummaryUrl = serverUrl + 'summaries/download/system';
// const downloadSummaryUrl = 'http://localhost:1917/summaries/download/system'; //
let emailSummaryUrl = serverUrl + 'summaries/email/system';
// const emailSummaryUrl = 'http://localhost:1917/summaries/email/system';
const mapBaseUrl = baseUrl + mapUrl;
const numPlaceUrl = serverUrl + 'map/pins/numPlace';
const closestUrl = serverUrl + 'map/pins/closest';
const urlContactForm = serverUrl + 'contact/';
const easyPayFileUploaderUrl = serverUrl + 'summaries/easyPay';
// const baseDateUrl = serverUrl + 'lottery/base-date';
const urlNotConvForm = serverUrl + 'notConvertible';
// const urlRemainingPremium = serverUrl + 'remainingPremium';
const urlAi = serverUrl + 'ai';

let enableAi = true;
const DEFER_STEP1_RESULTS_UNTIL_AI_ANSWER = false;
let deferredStep1Results;
let deferredStep1SelectStates;
let fetchedYears;
let fetchedModels;
let fetchedModelObj;
let foundVehicleObj;
let suggestedPricesChanges = [];
let userSelections = { selectedFuel: 'lpg', vehicle: {}, calculator: {}, easyPay: {} };
let userInfo = { username: '', email: '', phone: '' };
const preferredStorage = localStorage;
//one week and one hour
// const fuelPricesCacheTime = 1000 * 60 * 60 * 24 * 7 + 1000 * 60 * 60;
// const numPlacesCacheTime = 1000 * 60 * 60 * 24 * 7 + 1000 * 60 * 60;
let fetchedPinsLength,
  fetchedClosests,
  isLocationSelected = false,
  geolocationError = false;
let formType = 'DOWNLOAD';

const makeSelect = document.querySelector('#makeSelect');
const modelSelect = document.querySelector('#modelSelect');
const yearSelect = document.querySelector('#yearSelect');
const descriptionSelect = document.querySelector('#descriptionSelect');
const step1VehicleSelects = [makeSelect, modelSelect, yearSelect, descriptionSelect];
let step1SelectLockTooltip;

document.addEventListener('pointermove', event => {
  if (!deferredStep1SelectStates) {
    if (step1SelectLockTooltip?.classList.contains('is-visible')) {
      hideStep1SelectLockTooltip();
    }
    return;
  }

  if (event.pointerType === 'touch') {
    hideStep1SelectLockTooltip();
    return;
  }

  const hoveredSelect = step1VehicleSelects.find(select => {
    const bounds = select.getBoundingClientRect();
    return (
      event.clientX >= bounds.left &&
      event.clientX <= bounds.right &&
      event.clientY >= bounds.top &&
      event.clientY <= bounds.bottom
    );
  });

  if (hoveredSelect) {
    showStep1SelectLockTooltip(hoveredSelect);
  } else {
    hideStep1SelectLockTooltip();
  }
});

document.addEventListener('pointerout', event => {
  if (!event.relatedTarget) hideStep1SelectLockTooltip();
});
window.addEventListener('blur', hideStep1SelectLockTooltip);

const suggestedContainers = document.querySelectorAll('.suggested-container');
let suggestedSystems;
let driveOftenIndexValue = 2;

const lpgSystemQueryDict = {
  604701308: 'di3000b', //Direct Injection
  604701310: 'di3000b-uhpii', //Direct Injection UHPII
  604701305: 'di60-uhpii', //Direct Injection ExR UHPII
  604701306: 'di108-uhpii', //Direct Injection ExR UHPII
  604701304: 'di60-dd', //Direct Injection ExR DD
  604701309: 'di3000b-dd', //Direct Injection DD
  604701574: 'di60canff-dd', //Direct Injection ExR CAN FF DD
  604701559: 'di60canff-uhpii', //Direct Injection ExR CAN FF UHPII
  604701307: 'di108-8cyl-uhpii' //Direct Injection ExR UHPII
};

const cngSystemQueryDict = {
  604701308: 'di3000b', //Direct Injection
  604701310: 'di3000b', //Direct Injection
  604701305: 'di60', //Direct Injection ExR
  604701306: 'di108', //Direct Injection ExR 5-6cyl
  604701304: 'di60', //Direct Injection ExR
  604701309: 'di3000b', //Direct Injection
  604701574: 'di60canff', //Direct Injection ExR CAN FF
  604701559: 'di60canff', //Direct Injection ExR CAN FF
  604701307: 'di108-8cyl' //Direct Injection ExR 8cyl
};

const apaitoumenaEmulatorTypes = ['p', 'b6', 'b8', 'hp', 'double-hp', 'tap'];
const cngOnlyEmulatorTypes = ['b6', 'b8', 'f', 'p', 'tap'];
const emulatorTextDict = {
  p: 'Fuel Pressure Emulator',
  t: 'Reducer Lovato RGJ DD',
  f: 'Petrol Level Emulator',
  b6: 'Petrol Injectors Emulator',
  b8: 'Dual Injector Engine 4x2 = 8cyl',
  hp: 'Εξαερωτής RGJ UHPII έως 350HP',
  'double-hp': 'Διπλός Εξαερωτής RGJ UHPII άνω των 350HP',
  tap: 'Timing Advanced Processor'
};
const emulatorIsMandatoryDict = {
  p: true,
  t: false,
  f: false,
  b6: true,
  b8: true,
  hp: true,
  'double-hp': true,
  tap: true
};
const emulatorPriceDict = {
  p: 85,
  b6: 95,
  b8: -250, // - from cobd 8cyl = 1000€
  hp: 90,
  'double-hp': 130,
  t: 90,
  f: 85,
  tap: 100
};
//90eurw sthn timh gia ta panw apo 180 hp

let emulatorSelected = false;

const systemNamesFromIdDict = {
  'notConvertible-lpg': ['not convertible lpg'],
  'notConvertible-cng': ['not convertible cng'],
  'notConvertible-form': ['not convertible form'],

  'suggested-lpg-ego': ['Lovato E-GO II'],
  'suggested-lpg-exr': ['Lovato Smart ExR'],
  'suggested-lpg-exr-ego': ['Lovato Smart ExR', 'Lovato E-GO II'],
  'suggested-lpg-cobd-exr': ['Lovato C-OBD II', 'Lovato Smart ExR'],
  'suggested-lpg-cobd': ['Lovato C-OBD II'],
  'suggested-lpg-cobd-6cyl': ['Lovato C-OBD II 5-6cyl'],
  'suggested-lpg-cobd-8cyl': ['Lovato C-OBD II 8cyl'],

  'suggested-lpg-di3000b': ['Lovato Direct Injection'],
  'suggested-lpg-di3000b-uhpii': ['Lovato Direct Injection UHPII'],
  'suggested-lpg-di60-uhpii': ['Lovato Direct Injection ExR UHPII'],
  'suggested-lpg-di108-uhpii': ['Lovato Direct Injection ExR UHPII 5-6cyl'],
  'suggested-lpg-di60-dd': ['Lovato Direct Injection ExR DD'],
  'suggested-lpg-di3000b-dd': ['Lovato Direct Injection DD'],
  'suggested-lpg-di60canff-dd': ['Lovato Direct Injection ExR CAN FF DD'],
  'suggested-lpg-di60canff-uhpii': ['Lovato Direct Injection ExR CAN FF UHPII'],
  'suggested-lpg-di108-8cyl-uhpii': ['Lovato Direct Injection ExR UHPII 8cyl'],

  'suggested-lpg-monou': ['Lovato Μονού Ψεκασμού'],
  'suggested-cng-ego': ['Lovato E-GO II'],
  'suggested-cng-exr': ['Lovato Smart ExR'],
  'suggested-cng-exr-ego': ['Lovato Smart ExR', 'Lovato E-GO II'],
  'suggested-cng-cobd-exr': ['Lovato C-OBD II', 'Lovato Smart ExR'],
  'suggested-cng-cobd': ['Lovato C-OBD II'],
  'suggested-cng-cobd-6cyl': ['Lovato C-OBD II 5-6cyl'],
  'suggested-cng-cobd-8cyl': ['Lovato C-OBD II 8cyl'],
  'suggested-cng-di3000b': ['Lovato Direct Injection'],
  'suggested-cng-di60': ['Lovato Direct Injection ExR'],
  'suggested-cng-di60canff': ['Lovato Direct Injection ExR CAN FF'],
  'suggested-cng-di108': ['Lovato Direct Injection ExR 5-6cyl'],
  'suggested-cng-di108-8cyl': ['Lovato Direct Injection ExR 8cyl'],
  'suggested-cng-monou': ['Lovato Μονού Ψεκασμού']
};

const makeImgPrefix = 'https://uploads-ssl.webflow.com/60362f40a83dcf0034eb880b/';
const makeImgDict = {
  'ALFA ROMEO': '6077f1d502c7ef4d03ff154b_Alfa_Romeo.avif',
  'ALFA ROMEO PNG': '6077f1d502c7ef4d03ff154b_Alfa_Romeo.png',
  AUDI: '6077f607b580721ba1274496_Audi.png',
  BMW: '6077f607325eb960af680a4e_BMW.png',
  CADILLAC: '61b8fd8721dd7f462b25e630_Cadillac.png',
  CHEVROLET: '6077f60729203574193c205c_Chevrolet.png',
  CHRYSLER: '6077f6077735848685f48c4d_Chrysler.png',
  CITROEN: '6077f607703f5581b7a6b6e9_Citroen.png',
  DACIA: '6077f607ac4c2566782969fa_Dacia.png',
  DAEWOO: '6077f6096e3ae999700f15ad_Daewoo.png',
  DAIHATSU: '6077f6095e0f21739e801c4d_Daihatsu.png',
  DODGE: '6077f60929203581043c205d_Dodge.png',
  DS: {
    prefix: false,
    url: 'https://cdn.prod.website-files.com/60362f40a83dcf0034eb880b/6aa92eb30933d2af87685b8f_ds%20100.png'
  },
  FIAT: '6077f609aecccf25fc3868f0_Fiat.png',
  FORD: '6077f609ed355314a4ea8ba7_Ford.png',
  HONDA: '6077f6094bacedfa12748b66_Honda.png',
  HUMMER: '6077f609325eb912c5680a51_Hummer.png',
  HYUNDAI: '6077f60969316192201b5e9a_Hyundai.png',
  JAGUAR: '6077f609703f555667a6b6eb_Jaguar.png',
  JEEP: '6077f6099881859ece0dc158_Jeep.png',
  KGM: {
    prefix: false,
    url: 'https://cdn.prod.website-files.com/60362f40a83dcf0034eb880b/6aa91c9909f535ac74cec733_kgm_logo_100.png'
  },
  KIA: '6077f609ed35535997ea8ba8_Kia.jpg',
  LADA: '6077f60b7735848bc7f48c50_Lada.png',
  LANCIA: '6077f60b703f55244fa6b6ec_Lancia.png',
  'LAND ROVER': '6077f60baecccf47553868f2_Land_Rover.png',
  LEXUS: '6077f60b02c7ef3588ff4bed_Lexus.png',
  MAZDA: '6077f60bac4c25e840296a07_Mazda.png',
  'MERCEDES-BENZ': '6077f60b2cf4c1fc9aeb4a97_Mercedes-Benz.png',
  MG: '63132f4ce66c6bff8c0bdbba_MG.png',
  MINI: '6077f60dec0785fc99826f63_Mini.png',
  MITSUBISHI: '6077f60df4fa193ad096cf91_Mitsubishi.png',
  NISSAN: '6077f60c3f6057d3245ac3fd_Nissan.png',
  OPEL: '6077f60d8ec314543c0c7030_Opel.png',
  PEUGEOT: '6077f60da5cf01576cad4d60_Peugeot.png',
  PORSCHE: '6077f60dec07850afc826f64_Porsche.png',
  RENAULT: '6077f60e7c02f416a420a7ea_Renault.png',
  ROVER: '6077f60deb33aa3e792d0d74_Rover.png',
  SAAB: '6077f60dde273a2a845dc8c0_Saab.png',
  SEAT: '6077f60e66bedcb79fa5a7ff_Seat.png',
  SKODA: '6077f60e9d13c22e7326344f_Skoda.png',
  SMART: '6077f60dacb311235e2254ff_Smart.png',
  SUBARU: '6077f60f51e2742da00ac18a_Subaru.png',
  SUZUKI: '6077f60f1fb9c523b6315031_Suzuki.png',
  TOYOTA: '6077f60f163ba8861a8a41ee_Toyota.png',
  VOLVO: '6077f60f6931617b461b5e9e_Volvo.png',
  VW: '6077f60f66bedc404ea5a800_VW.png'
};

function getMakeImgUrl(make) {
  if (makeImgDict[make]?.prefix === false) {
    return makeImgDict[make].url;
  }
  return makeImgPrefix + makeImgDict[make];
}

const systemFullKitLogoUrlPrefix = 'https://uploads-ssl.webflow.com/60362f40a83dcf0034eb880b/';
const systemFullKitLogoUrlDict = {
  'Lovato E-GO II': {
    fullKit: {
      lpg: systemFullKitLogoUrlPrefix + '60eee7346ab570f60d7bb37a_4cyl-lpg-ego.jpg',
      cng: systemFullKitLogoUrlPrefix + '60ef6754280dc37314e8f73e_4cyl-cng-ego.jpg'
    },
    logo: {
      lpg: systemFullKitLogoUrlPrefix + '6088406ac599186f8b2b6a24_ego-logo-02.svg',
      cng: systemFullKitLogoUrlPrefix + '6088406ac599186f8b2b6a24_ego-logo-02.svg'
    },
    pngLogo: {
      lpg: systemFullKitLogoUrlPrefix + '610521c827db504fc22c670e_ego-logo.png',
      cng: systemFullKitLogoUrlPrefix + '610521c827db504fc22c670e_ego-logo.png'
    }
  },
  'Lovato Smart ExR': {
    fullKit: {
      lpg: systemFullKitLogoUrlPrefix + '60eee733adf1d40cb74f7833_4cyl-lpg-smart.jpg',
      cng: systemFullKitLogoUrlPrefix + '60ef6754af4e784afb8330cf_4cyl-cng-smart-exr.jpg'
    },
    logo: {
      lpg: systemFullKitLogoUrlPrefix + '622a02bdd112ce17bceea736_smart-exr-flat-03.svg',
      cng: systemFullKitLogoUrlPrefix + '622a02bdd112ce17bceea736_smart-exr-flat-03.svg'
    },
    pngLogo: {
      lpg: systemFullKitLogoUrlPrefix + '6105218ad75db243ceeb475a_exr-logo.png',
      cng: systemFullKitLogoUrlPrefix + '6105218ad75db243ceeb475a_exr-logo.png'
    }
  },
  'Lovato C-OBD II': {
    fullKit: {
      lpg: systemFullKitLogoUrlPrefix + '60eee60f5628ed4315175916_4cyl-lpg-cobd.jpg',
      cng: systemFullKitLogoUrlPrefix + '60ef67541fd9cd4ad1733d00_4cyl-cng-cobd.jpg'
    },
    logo: {
      lpg: systemFullKitLogoUrlPrefix + '60883f7a4d700e4999151d5c_c-obd-logo-01.svg',
      cng: systemFullKitLogoUrlPrefix + '60883f7a4d700e4999151d5c_c-obd-logo-01.svg'
    },
    pngLogo: {
      lpg: systemFullKitLogoUrlPrefix + '610521b043afc02057ae8d57_c-obd-logo.png',
      cng: systemFullKitLogoUrlPrefix + '610521b043afc02057ae8d57_c-obd-logo.png'
    }
  },
  'Lovato C-OBD II 5-6cyl': {
    fullKit: {
      lpg: systemFullKitLogoUrlPrefix + '60eee733d5512eddeaba0e27_6-cyl-lpg-cobd.jpg',
      cng: systemFullKitLogoUrlPrefix + '60ef675387535ba8bd37a04b_6-cyl-cng-cobd.jpg'
    },
    cylsDescr: '5-6cyl',
    logo: {
      lpg: systemFullKitLogoUrlPrefix + '60883f7a4d700e4999151d5c_c-obd-logo-01.svg',
      cng: systemFullKitLogoUrlPrefix + '60883f7a4d700e4999151d5c_c-obd-logo-01.svg'
    },
    pngLogo: {
      lpg: systemFullKitLogoUrlPrefix + '610521b043afc02057ae8d57_c-obd-logo.png',
      cng: systemFullKitLogoUrlPrefix + '610521b043afc02057ae8d57_c-obd-logo.png'
    }
  },
  'Lovato C-OBD II 8cyl': {
    fullKit: {
      lpg: systemFullKitLogoUrlPrefix + '60eee73479dd0f4e870b8c45_8-cyl-lpg-cobd.jpg',
      cng: systemFullKitLogoUrlPrefix + '60ef6755572ae6790a962780_8-cyl-cng-cobd.jpg'
    },
    cylsDescr: '8cyl',
    logo: {
      lpg: systemFullKitLogoUrlPrefix + '60883f7a4d700e4999151d5c_c-obd-logo-01.svg',
      cng: systemFullKitLogoUrlPrefix + '60883f7a4d700e4999151d5c_c-obd-logo-01.svg'
    },
    pngLogo: {
      lpg: systemFullKitLogoUrlPrefix + '610521b043afc02057ae8d57_c-obd-logo.png',
      cng: systemFullKitLogoUrlPrefix + '610521b043afc02057ae8d57_c-obd-logo.png'
    }
  },

  //DI
  'Lovato Direct Injection': {
    fullKit: {
      lpg: systemFullKitLogoUrlPrefix + '60eee7341aea14affe7a7745_4cyl-lpg-DI.jpg',
      cng: systemFullKitLogoUrlPrefix + '60ef6754a7bdb14d467b2a9b_4cyl-cng-DI.jpg'
    },
    logo: {
      lpg: systemFullKitLogoUrlPrefix + '608843a4610d5c0d5968174c_direct-logo-04.svg',
      cng: systemFullKitLogoUrlPrefix + '608843a4610d5c0d5968174c_direct-logo-04.svg'
    },
    pngLogo: {
      lpg: systemFullKitLogoUrlPrefix + '61052116bda194738e42d1c5_di-logo.png',
      cng: systemFullKitLogoUrlPrefix + '61052116bda194738e42d1c5_di-logo.png'
    }
  },
  'Lovato Direct Injection ExR': {
    fullKit: {
      cng: systemFullKitLogoUrlPrefix + '60ef6754b39a8f3c2e68a726_4cyl-cng-DI-exr.jpg'
    },
    logo: { cng: systemFullKitLogoUrlPrefix + '608842f17c61a41e6f07fe13_di-exr-logo-04.svg' },
    pngLogo: { cng: systemFullKitLogoUrlPrefix + '610521dc5b98822c26e0144d_di-exr-logo.png' }
  },

  'Lovato Direct Injection UHPII': {
    fullKit: {
      lpg: systemFullKitLogoUrlPrefix + '60eee7341aea14affe7a7745_4cyl-lpg-DI.jpg'
    },
    logo: { lpg: systemFullKitLogoUrlPrefix + '61b71f1388d4d57ff9843091_DI-UHPII.svg' },
    pngLogo: { lpg: systemFullKitLogoUrlPrefix + '61b71f1c86fca5d72d1a5a64_DI-UHPII.png' }
  },
  'Lovato Direct Injection ExR UHPII': {
    fullKit: {
      lpg: systemFullKitLogoUrlPrefix + '60eee73476c7f3f6e21a5dd8_4cyl-lpg-DI-exr.jpg'
    },
    logo: { lpg: systemFullKitLogoUrlPrefix + '61b71f12b96f0a0e014dec6d_DI-EXR-UHPII.svg' },
    pngLogo: { lpg: systemFullKitLogoUrlPrefix + '61b71f1c88d4d54f4d8431a4_DI-EXR-UHPII.png' }
  },
  'Lovato Direct Injection ExR UHPII 5-6cyl': {
    fullKit: {
      lpg: systemFullKitLogoUrlPrefix + '60eee73479dd0f30d40b8c44_6-cyl-lpg-DI-exr.jpg',
      cng: systemFullKitLogoUrlPrefix + '60ef6753d4f2f6533da6f5d7_6-cyl-cng-DI-exr.jpg'
    },
    cylsDescr: '5-6cyl',
    logo: { lpg: systemFullKitLogoUrlPrefix + '61b71f12b96f0a0e014dec6d_DI-EXR-UHPII.svg' },
    pngLogo: { lpg: systemFullKitLogoUrlPrefix + '61b71f1c88d4d54f4d8431a4_DI-EXR-UHPII.png' }
  },
  'Lovato Direct Injection ExR 5-6cyl': {
    fullKit: { cng: systemFullKitLogoUrlPrefix + '60ef6753d4f2f6533da6f5d7_6-cyl-cng-DI-exr.jpg' },
    cylsDescr: '5-6cyl',
    logo: { cng: systemFullKitLogoUrlPrefix + '608842f17c61a41e6f07fe13_di-exr-logo-04.svg' },
    pngLogo: { cng: systemFullKitLogoUrlPrefix + '610521dc5b98822c26e0144d_di-exr-logo.png' }
  },
  'Lovato Direct Injection ExR DD': {
    fullKit: { lpg: systemFullKitLogoUrlPrefix + '60eee73476c7f3f6e21a5dd8_4cyl-lpg-DI-exr.jpg' },
    logo: { lpg: systemFullKitLogoUrlPrefix + '61b71f11d60a033413f2f3fc_DI-EXR-DD.svg' },
    pngLogo: { lpg: systemFullKitLogoUrlPrefix + '61b71f192fdd336f76ea0a54_DI-EXR-DD.png' }
  },
  'Lovato Direct Injection DD': {
    fullKit: { lpg: systemFullKitLogoUrlPrefix + '60eee7341aea14affe7a7745_4cyl-lpg-DI.jpg' },
    logo: { lpg: systemFullKitLogoUrlPrefix + '61b71f10b6166640ccb3f619_DI-DD.svg' },
    pngLogo: { lpg: systemFullKitLogoUrlPrefix + '61b71f19292185d881e24ef3_DI-DD.png' }
  },
  'Lovato Direct Injection ExR CAN FF DD': {
    fullKit: {
      lpg: systemFullKitLogoUrlPrefix + '60eee73476c7f3f6e21a5dd8_4cyl-lpg-DI-exr.jpg',
      cng: systemFullKitLogoUrlPrefix + '60ef6754b39a8f3c2e68a726_4cyl-cng-DI-exr.jpg'
    },
    logo: { lpg: systemFullKitLogoUrlPrefix + '61b71f126bc64e2e221b4c41_DI-CAN-FF-DD.svg' },
    pngLogo: { lpg: systemFullKitLogoUrlPrefix + '61b71f19d60a038cdcf2f496_DI-EXR-CAN-FF-DD.png' }
  },
  'Lovato Direct Injection ExR CAN FF UHPII': {
    fullKit: {
      lpg: systemFullKitLogoUrlPrefix + '60eee73476c7f3f6e21a5dd8_4cyl-lpg-DI-exr.jpg',
      cng: systemFullKitLogoUrlPrefix + '60ef6754b39a8f3c2e68a726_4cyl-cng-DI-exr.jpg'
    },
    logo: { lpg: systemFullKitLogoUrlPrefix + '61b71f13522f8bfd8f96a8c5_DI-EXR-CAN-FF-UHPII.svg' },
    pngLogo: {
      lpg: systemFullKitLogoUrlPrefix + '61b71f195f659e06efd543d8_DI-EXR-CAN-FF-UHPII.png'
    }
  },
  'Lovato Direct Injection ExR CAN FF': {
    fullKit: { cng: systemFullKitLogoUrlPrefix + '60ef6754b39a8f3c2e68a726_4cyl-cng-DI-exr.jpg' },
    logo: { cng: systemFullKitLogoUrlPrefix + '61b88412710b69bfcfde130d_DI-EXR-CAN-FF-05.svg' },
    pngLogo: { cng: systemFullKitLogoUrlPrefix + '61b8843c4e91a4356998ff18_DI-EXR-CAN-FF.png' }
  },
  'Lovato Direct Injection ExR UHPII 8cyl': {
    fullKit: { lpg: systemFullKitLogoUrlPrefix + '60eee73410da6d79bf573625_8-cyl-lpg-DI-exr.jpg' },
    cylsDescr: '8cyl',
    logo: { lpg: systemFullKitLogoUrlPrefix + '61b71f12b96f0a0e014dec6d_DI-EXR-UHPII.svg' },
    pngLogo: { lpg: systemFullKitLogoUrlPrefix + '61b71f1c88d4d54f4d8431a4_DI-EXR-UHPII.png' }
  },

  'Lovato Direct Injection ExR 8cyl': {
    fullKit: { cng: systemFullKitLogoUrlPrefix + '60ef6759d2274958726b8934_8-cyl-cng-DI-exr.jpg' },
    cylsDescr: '8cyl',
    logo: { cng: systemFullKitLogoUrlPrefix + '608842f17c61a41e6f07fe13_di-exr-logo-04.svg' },
    pngLogo: { cng: systemFullKitLogoUrlPrefix + '610521dc5b98822c26e0144d_di-exr-logo.png' }
  },

  'Lovato Μονού Ψεκασμού': {
    fullKit: {
      lpg: systemFullKitLogoUrlPrefix + '60f01499ce19af4ccee7b7ea_lpg-monou-simeiou.jpg',
      cng: systemFullKitLogoUrlPrefix + '60f014997b549b2900dc2d28_cng-monou-simeiou.jpg'
    },
    logo: {
      lpg: systemFullKitLogoUrlPrefix + '60a7d730fbc8089bc98263ae_monou-psekasmou-05.svg',
      cng: systemFullKitLogoUrlPrefix + '60a7d730fbc8089bc98263ae_monou-psekasmou-05.svg'
    },
    pngLogo: {
      lpg: systemFullKitLogoUrlPrefix + '610521a1778a96783b06a71d_monou-logo.png',
      cng: systemFullKitLogoUrlPrefix + '610521a1778a96783b06a71d_monou-logo.png'
    }
  }
};

const strictSummaryPolicyReferrers = ['kalogritsasgas.gr', 'autoroumeliotis.gr']; //

const VAT = 1.24;

//SELECTED FUEL
lpgFuelSelectBtns = document.querySelectorAll('.lpg-fuel-select-btn');
cngFuelSelectBtns = document.querySelectorAll('.cng-fuel-select-btn');

//EASY PAY
const prokatavoliNoCreditSlider = document.querySelector('.prokatavoli-no-credit-slider');
const prokatavoliCreditSlider = document.querySelector('.prokatavoli-credit-slider');

const doseisNoCreditSlider = document.querySelector('.doseis-no-credit-slider');
// const doseisCreditSelect = document.querySelector('.doseis-credit-select');
const doseisCreditSlider = document.querySelector('.doseis-credit-slider');

const noVehicleNoCreditSlider = document.querySelector('.no-vehicle-no-credit-slider');
const noVehicleCreditSlider = document.querySelector('.no-vehicle-credit-slider');
const noVehicleMetrhtaSlider = document.querySelector('.no-vehicle-metrhta-slider');

const prokatavoliNoCreditCover = document.querySelector('.prokatavoli-no-credit-cover');
const prokatavoliCreditCover = document.querySelector('.prokatavoli-credit-cover');

const doseisNoCreditCover = document.querySelector('.doseis-no-credit-cover');
const doseisCreditCover = document.querySelector('.doseis-credit-cover');

const noVehicleNoCreditCover = document.querySelector('.no-vehicle-no-credit-cover');
const noVehicleCreditCover = document.querySelector('.no-vehicle-credit-cover');
const noVehicleMetrhtaCover = document.querySelector('.no-vehicle-metrhta-cover');

const outputNoCreditProkatavoli = document.querySelector('.output-no-credit-prokatavoli');
const outputCreditProkatavoli = document.querySelector('.output-credit-prokatavoli');

const outputNoCreditDoseis = document.querySelector('.output-no-credit-doseis');
const outputCreditDoseis = document.querySelector('.output-credit-doseis');

const outputNoCreditNoVehicle = document.querySelector('.output-no-credit-no-vehicle');
const outputCreditNoVehicle = document.querySelector('.output-credit-no-vehicle');
const outputMetrhtaNoVehicle = document.querySelector('.output-metrhta-no-vehicle');

const noCreditProkatavoliMinus = document.querySelector('.no-credit-prokatavoli-minus');
const noCreditProkatavoliPlus = document.querySelector('.no-credit-prokatavoli-plus');
const creditProkatavoliMinus = document.querySelector('.credit-prokatavoli-minus');
const creditProkatavoliPlus = document.querySelector('.credit-prokatavoli-plus');

const noCreditDoseisMinus = document.querySelector('.no-credit-doseis-minus');
const noCreditDoseisPlus = document.querySelector('.no-credit-doseis-plus');
const creditDoseisMinus = document.querySelector('.credit-doseis-minus');
const creditDoseisPlus = document.querySelector('.credit-doseis-plus');

const noCreditNoVehicleMinus = document.querySelector('.no-credit-no-vehicle-minus');
const noCreditNoVehiclePlus = document.querySelector('.no-credit-no-vehicle-plus');
const creditNoVehicleMinus = document.querySelector('.credit-no-vehicle-minus');
const metrhtaNoVehicleMinus = document.querySelector('.metrhta-no-vehicle-minus');
const creditNoVehiclePlus = document.querySelector('.credit-no-vehicle-plus');
const metrhtaNoVehiclePlus = document.querySelector('.metrhta-no-vehicle-plus');

const noCreditEnapomeinanPoso = document.querySelector('.no-credit-enapomeinan-poso');
const creditEnapomeinanPoso = document.querySelector('.credit-enapomeinan-poso');

const noCreditFinalCost = document.querySelector('.no-credit-final-cost');
const creditFinalCost = document.querySelector('.credit-final-cost');

const noCreditMonthlyCost = document.querySelector('.no-credit-monthly-cost');
const noCreditMonthlyGain = document.querySelector('.no-credit-monthly-gain');
const creditMonthlyCost = document.querySelector('.credit-monthly-cost');
const creditMonthlyGain = document.querySelector('.credit-monthly-gain');
const metrhtaFinalCost = document.querySelector('.metrhta-final-cost');
const metrhtaYearlyGain = document.querySelector('.metrhta-yearly-gain');

const minProkatavoliNoCreditSliderText = document.querySelector(
  '.min-prokatavoli-no-credit-slider-text'
);
const maxProkatavoliNoCreditSliderText = document.querySelector(
  '.max-prokatavoli-no-credit-slider-text'
);
const minProkatavoliCreditSliderText = document.querySelector(
  '.min-prokatavoli-credit-slider-text'
);
const maxProkatavoliCreditSliderText = document.querySelector(
  '.max-prokatavoli-credit-slider-text'
);

const minDoseisNoCreditSliderText = document.querySelector('.min-doseis-no-credit-slider-text');
const maxDoseisNoCreditSliderText = document.querySelector('.max-doseis-no-credit-slider-text');
const minDoseisCreditSliderText = document.querySelector('.min-doseis-credit-slider-text');
const maxDoseisCreditSliderText = document.querySelector('.max-doseis-credit-slider-text');

const minNoVehicleNoCreditSliderText = document.querySelector(
  '.min-no-vehicle-no-credit-slider-text'
);
const maxNoVehicleNoCreditSliderText = document.querySelector(
  '.max-no-vehicle-no-credit-slider-text'
);
const minNoVehicleCreditSliderText = document.querySelector('.min-no-vehicle-credit-slider-text');
const maxNoVehicleCreditSliderText = document.querySelector('.max-no-vehicle-credit-slider-text');
const minNoVehicleMetrhtaSliderText = document.querySelector('.min-no-vehicle-metrhta-slider-text');
const maxNoVehicleMetrhtaSliderText = document.querySelector('.max-no-vehicle-metrhta-slider-text');

const fuelPricesSelect = document.querySelector('#fuelPricesSelect');
const notConvertibleFormLocationSelect = document.querySelector(
  '#notConvertibleFormLocationSelect'
);

const notificationIconBasket = document.querySelector('.notification-icon-basket');

const storesLocationSelect = document.querySelector('#selectStores');

let noCreditInterest = 12.6;

let creditInterest = 8.2; //7.2 //credit + isfora

// let sourceReferrerDomain;
// let remainingPremium = null; // 'always';

const h2FuelSelection = document.querySelector('.h2-fuel-selection');
const notConvFormSubmitBtn = document.querySelector('#notConvFormSubmitBtn');

document.addEventListener('DOMContentLoaded', () => {
  // initRemainingPremium();
  if (preferredStorage.userSelections) userSelections = getUserSelections();
  userSelections.selectedFuel = 'lpg';

  initSelects();
  initContainersTabs();
  initFuelPrices();
  initDriveOftenRadio();
  initSelectedFuelListeners();
  initCalcOptions();
  initEasyPay();
  initStores();
  //localStorage.clear();
  //initStorage();
  initMails();
  initUserInfo();
  initBasket();
  // initCss();

  // initLotteryCountdown();

  showFacebookBrowserProblem(isFacebookBrowser());

  initStepInterval();
  initProgressSteps();

  // initHint();

  // getSourceReferrerDomain();
  initForeignReferrerOptions();

  // hideSuggestedContainers();

  initPulses();
  // configGtag();
  initNotConvSubmitBtn();

  easyPayFileUploader();

  initAi();
});

// function configGtag() {
//   gtag('config', 'G-1BV1MH8CNJ', { global_referrer_domain: sourceReferrerDomain });
// }

// function initRemainingPremium() {
//   fetch(urlRemainingPremium)
//     .then(res => res.json())
//     .then(data => {
//       document.querySelector('#remainingPremium').textContent = data?.remaining || 500;
//       remainingPremium = data?.remaining;
//     })
//     .catch(e => console.error('Error on FuelPrices Fetch:', e));
// }

function initNotConvSubmitBtn() {
  document.querySelector('#notConvFormSubmitBtn').setAttribute('type', 'button');
}

function initPulses() {
  const carPulse = document.createElement('div');
  carPulse.classList.add('pulse', 'car-pulse');
  document.querySelector('#email-form').prepend(carPulse);

  const summaryPulse = document.createElement('div');
  summaryPulse.classList.add('pulse', 'summary-pulse');
  document.querySelector('.summary-btns-container').prepend(summaryPulse);
  togglePulse('.summary-pulse', false);

  summaryPulse.addEventListener('click', e =>
    document.querySelector('.open-download-form').click()
  );
}

function togglePulse(pulseSelector, show) {
  document.querySelector(pulseSelector).style.display = show ? 'block' : 'none';
}

function hideSuggestedContainers() {
  suggestedContainers.forEach(c => (c.style.display = 'none'));
}

function initForeignReferrerOptions() {
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.has('foreignReferrer') && urlParams.get('foreignReferrer') === 'true') {
    const dontShowEls = [
      '.nav-link-container',
      '.menu-button.w-nav-button',
      '#stores',
      '#testimonials',
      '#remarketing',
      '#contact',
      '#footer'
    ];
    if (!(urlParams.has('showHero') && urlParams.get('showHero') === 'true')) {
      // dontShowEls.push('#hero', '#vehicle img');
    } else {
      const newLink = `?foreignReferrer=true&domain=${sourceReferrerDomain}`;
      const gogasBtn = document.querySelector('#gogasBtn');
      gogasBtn.href = gogasBtn.href + newLink;
      // const gogasHeroImgA = document.querySelector('.hero-slide-2 a');
      // gogasHeroImgA.href = gogasHeroImgA.href + newLink;
    }

    dontShowEls.forEach(query => (document.querySelector(query).style.display = 'none'));

    document.querySelector('a.brand').target = '_blank';
    document.querySelector('.foreign-summary-text').textContent = 'έλα στο συνεργείο μας!';
    document.querySelector('#storesStepMenu .progress-text').textContent = 'Έλα στο συνεργείο μας';
    document.querySelector('#hamburgerMenuDiv').remove();

    adjustContactInfoContainer();
  }
}

function adjustContactInfoContainer() {
  document.querySelector('.email-overlay').remove();
  const outerHTML = document.querySelector('.email-contact-pop-up').outerHTML;
  document.querySelector('.email-contact-pop-up').remove();

  const div = document.createElement('div');
  div.innerHTML = outerHTML;
  const contactInfoContainer = div.firstChild;

  contactInfoContainer.style.position = 'absolute';
  contactInfoContainer.style.bottom = '-140px';
  contactInfoContainer.style.display = 'none';

  document.querySelector('#summary').prepend(contactInfoContainer);

  document
    .querySelector('#submitSummaryBtn')
    .addEventListener('click', e => handleSummarySubmit(e, 'form'));
  document.querySelector('.contact-pop-up-close').addEventListener('click', closeSummaryForm);

  initUserInfo();
}

// function initHint() {
//   document.querySelector('.hint').style.display = 'flex';
// }

function initProgressSteps() {
  changeProgressStepState('fuel', 'green');
  // changeProgressStepState('car', 'next');
}

function showFacebookBrowserProblem(show) {
  if (isFacebookBrowser()) {
    document.querySelector('.facebook-browser-div').style.display = show ? 'block' : 'none';
  }
}

function initCalcOptions() {
  resetCalc();
  // document.querySelector('#consumptionModelNameCalc').textContent = 'αυτοκίνητό σας';
  // document.querySelector('#consumptionModelNameCalc').classList.remove('calc-info-style');
}

function initBasket() {
  updateBasketSection({ resetNoVehicle: true });
  progressStepClickedOnSidebar(); //Close when progress step is clicked
}

function progressStepClickedOnSidebar() {
  document.querySelectorAll('.side-bar-content .step-progress .flex-step').forEach(stepEl =>
    stepEl.addEventListener('click', e => {
      document.querySelector('.side-bar-close').click();
    })
  );
}

function initMails() {
  [...document.querySelectorAll('.info-email')].map(
    el => (el.textContent = 'info@lovatohellas.gr')
  );
}

function initUserInfo() {
  userInfo = getUserInfo() || {};
  [...document.querySelectorAll('.user-info-username')].map(el => {
    el.value = userInfo.username || '';
    el.autocomplete = 'name';
  });
  [...document.querySelectorAll('.user-info-email')].map(el => {
    el.value = userInfo.email || '';
    el.autocomplete = 'email';
  });
  [...document.querySelectorAll('.user-info-phone')].map(el => {
    el.value = userInfo.phone || '';
    el.autocomplete = 'phone';
  });
  [...document.querySelectorAll('.user-info-address')].map(el => {
    el.value = userInfo.address || '';
    el.autocomplete = 'street-address';
  });
  [...document.querySelectorAll('.user-info-comment')].map(el => {
    el.value = userInfo.comment || '';
  });
  // userInfo.category = 0;

  [...document.querySelectorAll('.user-info-username')].map(element =>
    element.addEventListener('input', e => {
      [...document.querySelectorAll('.user-info-username')].map(el => {
        el.value = e.target.value;
      });
      userInfo.username = e.target.value;
      saveUserInfo();
    })
  );
  [...document.querySelectorAll('.user-info-email')].map(element =>
    element.addEventListener('input', e => {
      [...document.querySelectorAll('.user-info-email')].map(el => {
        el.value = e.target.value;
      });
      userInfo.email = e.target.value;
      saveUserInfo();
    })
  );

  [...document.querySelectorAll('.user-info-phone')].map(element =>
    element.addEventListener('input', e => {
      [...document.querySelectorAll('.user-info-phone')].map(el => {
        el.value = e.target.value;
      });
      userInfo.phone = e.target.value;
      saveUserInfo();
    })
  );
  [...document.querySelectorAll('.user-info-address')].map(element =>
    element.addEventListener('input', e => {
      [...document.querySelectorAll('.user-info-address')].map(el => {
        el.value = e.target.value;
      });
      userInfo.address = e.target.value;
      saveUserInfo();
    })
  );
  [...document.querySelectorAll('.user-info-comment')].map(element =>
    element.addEventListener('input', e => {
      [...document.querySelectorAll('.user-info-comment')].map(el => {
        el.value = e.target.value;
      });
      userInfo.comment = e.target.value;
      saveUserInfo();
    })
  );
}
function initContainersTabs() {
  const firstSystems = [
    ...document.querySelectorAll('.easy-pay-suggested-system-div.system-1st-selection')
  ];
  const secondSystems = [
    ...document.querySelectorAll('.easy-pay-suggested-system-div.system-2nd-selection')
  ];

  document.querySelectorAll('.system-switch').forEach(el => {
    el.addEventListener('click', e => {
      if (el.classList.contains('tab1')) {
        if (userSelections.easyPay.method === 'Χωρίς πιστωτική κάρτα') {
          firstSystems[0].click();
        } else if (userSelections.easyPay.method === 'Με πιστωτική κάρτα') {
          firstSystems[1].click();
        } else if (userSelections.easyPay.method === 'Μετρητά') {
          firstSystems[2].click();
        }
      }
      if (el.classList.contains('tab2')) {
        if (userSelections.easyPay.method === 'Χωρίς πιστωτική κάρτα') {
          secondSystems[0].click();
        } else if (userSelections.easyPay.method === 'Με πιστωτική κάρτα') {
          secondSystems[1].click();
        } else if (userSelections.easyPay.method === 'Μετρητά') {
          secondSystems[2].click();
        }
      }
    });
  });
}

function initSelects() {
  modelSelect.disabled = true;
  modelSelect.innerHTML = '<option value="">Μοντέλο</option>';
  yearSelect.disabled = true;
  yearSelect.innerHTML = '<option value="">Χρονολογία</option>';
  descriptionSelect.disabled = true;
  descriptionSelect.innerHTML = '<option value="">Περιγραφή</option>';
}

function initFuelPrices() {
  // if (
  //   userSelections &&
  //   userSelections.location &&
  //   userSelections.fuelPrices &&
  //   !isExpired(userSelections.fuelPrices.expDate)
  // ) {
  //   fuelPrices = userSelections.fuelPrices.prices;
  //   initPlaceSelects(userSelections.location.place);
  //   modifyFuelPriceSliders(userSelections.location.place);
  // } else {
  fetch(urlFuelPrices, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    }
  })
    .then(res => res.json())
    .then(data => {
      data.pop(); //removes m.o.
      fuelPrices = data;

      let newValue = 'ΑΤΤΙΚΗΣ';
      // if (
      //   userSelections &&
      //   userSelections.location &&
      //   userSelections.fuelPrices &&
      //   isExpired(userSelections.fuelPrices.expDate)
      // ) {
      // newValue = userSelections.location.place;
      // }

      userSelections.fuelPrices = {
        prices: fuelPrices
        // expDate: setExpDate(fuelPricesCacheTime)
      };

      initPlaceSelects(newValue);
      modifyFuelPriceSliders(newValue, { save: true });
    })
    .catch(e => console.error('Error on FuelPrices Fetch:', e));
}

// function setExpDate(ms) {
//   return new Date().getTime() + ms;
// }

// function isExpired(expDate) {
//   if (!expDate) return true;
//   return new Date().getTime() > expDate;
// }

function initDriveOftenRadio() {
  selectDriveOftenRadioInput(0);
  document.querySelector('.consumption-wrapper').style.display = 'none';
}

function initPlaceSelects(placeValue) {
  fuelPricesSelect.value = placeValue;
  [...document.querySelectorAll('.place-calc-descr')].map(
    el => (el.textContent = fuelPricesSelect.options[fuelPricesSelect.selectedIndex].textContent)
  );
  storesLocationSelect.value = placeValue;
}

fuelPricesSelect.addEventListener('change', e => {
  locationOnChange(e.target.value);

  updateBasketSection({ calculator: true });
  if (step2Triggered && !step3Triggered) {
    trigger_calculator_step_3({ triggered_via: 'click' });
  }
});
notConvertibleFormLocationSelect.addEventListener('change', e => {
  locationOnChange(e.target.value);
});

function modifyFuelPriceSliders(value, { save = false } = {}) {
  // console.log(fuelPrices);
  const locationObj = fuelPrices.find(obj => obj.place.indexOf(value) !== -1);
  if (!locationObj) return;

  sliders[2].value = locationObj.petrol;
  outputs[2].value = locationObj.petrol;
  calcCovers[2].style.width = calcCoverWidth(sliders[2]) + '%';
  sliders[3].value = locationObj.lpg;
  outputs[3].value = locationObj.lpg;
  calcCovers[3].style.width = calcCoverWidth(sliders[3]) + '%';
  calcResult(false);
  if (save) {
    userSelections.calculator.fuelPricesSelectedIndex = fuelPricesSelect.selectedIndex;
    userSelections.location = {
      index: fuelPricesSelect.selectedIndex,
      place: fuelPricesSelect.value
    };
    saveUserSelections();
  }
}

function initSelectedFuelListeners() {
  cngFuelSelectBtns.forEach(cngBtn => {
    cngBtn.addEventListener('click', e => {
      step2Triggered = false;
      if (userSelections.selectedFuel === 'cng') return;
      userSelections.selectedFuel = 'cng';
      saveUserSelections();

      h2FuelSelection.textContent = 'φυσικού αερίου';

      const activeContainer = getActiveContainer();
      if (activeContainer) {
        activeContainer.style.display = 'none';
        showResults(fetchedModelObj);
      }
      calcResult();
      configureEasyPayMonthlyGain();
      updateBasketSection({ selectedFuel: true });
    });
  });
  lpgFuelSelectBtns.forEach(lpgBtn => {
    lpgBtn.addEventListener('click', e => {
      step2Triggered = false;
      if (userSelections.selectedFuel === 'lpg') return;
      userSelections.selectedFuel = 'lpg';
      saveUserSelections();

      h2FuelSelection.textContent = 'υγραεριοκίνησης';

      const activeContainer = getActiveContainer();
      if (activeContainer) {
        activeContainer.style.display = 'none';
        showResults(fetchedModelObj);
      }
      calcResult();
      configureEasyPayMonthlyGain();
      updateBasketSection({ selectedFuel: true });
    });
  });
}

function initEasyPay() {
  initNoCredit();
  initCredit();
  initMetrhta();
  initEasyPayTabs();
  initEasyPaySystemSelection();
  resetEasyPay();
}

function initNoCredit() {
  prokatavoliNoCreditSlider.addEventListener('input', e =>
    prokatavoliNoCreditSliderOnChange(e.target.value)
  );
  doseisNoCreditSlider.addEventListener('input', e => doseisNoCreditSliderOnChange(e.target.value));
  noVehicleNoCreditSlider.addEventListener('input', e =>
    noVehicleNoCreditSliderOnChange(e.target.value)
  );

  outputNoCreditProkatavoli.addEventListener('change', function () {
    if (+this.value > +prokatavoliNoCreditSlider.max) this.value = prokatavoliNoCreditSlider.max;
    if (+this.value < +prokatavoliNoCreditSlider.min) this.value = prokatavoliNoCreditSlider.min;
    if (+this.value) this.value = Math.round(+this.value);
    prokatavoliNoCreditSliderOnChange(this.value);
  });

  outputNoCreditDoseis.addEventListener('change', function () {
    if (+this.value > +doseisNoCreditSlider.max) this.value = doseisNoCreditSlider.max;
    if (+this.value < +doseisNoCreditSlider.min) this.value = doseisNoCreditSlider.min;
    if (+this.value) this.value = Math.round(+this.value);
    doseisNoCreditSliderOnChange(this.value);
  });

  outputNoCreditNoVehicle.addEventListener('change', function () {
    if (+this.value > +noVehicleNoCreditSlider.max) this.value = noVehicleNoCreditSlider.max;
    if (+this.value < +noVehicleNoCreditSlider.min) this.value = noVehicleNoCreditSlider.min;
    if (+this.value) this.value = Math.round(+this.value);
    noVehicleNoCreditSliderOnChange(this.value);
  });

  noCreditProkatavoliMinus.addEventListener('click', () =>
    prokatavoliNoCreditSliderOnChange(
      parseInt(prokatavoliNoCreditSlider.value) - parseInt(prokatavoliNoCreditSlider.step)
    )
  );
  noCreditProkatavoliPlus.addEventListener('click', () =>
    prokatavoliNoCreditSliderOnChange(
      parseInt(prokatavoliNoCreditSlider.value) + parseInt(prokatavoliNoCreditSlider.step)
    )
  );

  noCreditDoseisMinus.addEventListener('click', () =>
    doseisNoCreditSliderOnChange(
      parseInt(doseisNoCreditSlider.value) - parseInt(doseisNoCreditSlider.step)
    )
  );
  noCreditDoseisPlus.addEventListener('click', () =>
    doseisNoCreditSliderOnChange(
      parseInt(doseisNoCreditSlider.value) + parseInt(doseisNoCreditSlider.step)
    )
  );

  noCreditNoVehicleMinus.addEventListener('click', () =>
    noVehicleNoCreditSliderOnChange(
      parseInt(noVehicleNoCreditSlider.value) - parseInt(noVehicleNoCreditSlider.step)
    )
  );
  noCreditNoVehiclePlus.addEventListener('click', () =>
    noVehicleNoCreditSliderOnChange(
      parseInt(noVehicleNoCreditSlider.value) + parseInt(noVehicleNoCreditSlider.step)
    )
  );
}
function initCredit() {
  noVehicleCreditSlider.addEventListener('input', e =>
    noVehicleCreditSliderOnChange(e.target.value)
  );
  prokatavoliCreditSlider.addEventListener('input', e =>
    prokatavoliCreditSliderOnChange(e.target.value)
  );
  // doseisCreditSelect.addEventListener('change', e => doseisCreditSelectOnChange(e.target.value));

  doseisCreditSlider.addEventListener('input', e => doseisCreditSliderOnChange(e.target.value));

  outputCreditProkatavoli.addEventListener('change', function () {
    if (+this.value > +prokatavoliCreditSlider.max) this.value = prokatavoliCreditSlider.max;
    if (+this.value < +prokatavoliCreditSlider.min) this.value = prokatavoliCreditSlider.min;
    if (+this.value) this.value = Math.round(+this.value);
    prokatavoliCreditSliderOnChange(this.value);
  });

  outputCreditDoseis.addEventListener('change', function () {
    if (+this.value > +doseisCreditSlider.max) this.value = doseisCreditSlider.max;
    if (+this.value < +doseisCreditSlider.min) this.value = doseisCreditSlider.min;
    if (+this.value) this.value = Math.round(+this.value);
    doseisCreditSliderOnChange(this.value);
  });

  outputCreditNoVehicle.addEventListener('change', function () {
    if (+this.value > +noVehicleCreditSlider.max) this.value = noVehicleCreditSlider.max;
    if (+this.value < +noVehicleCreditSlider.min) this.value = noVehicleCreditSlider.min;
    if (+this.value) this.value = Math.round(+this.value);
    noVehicleCreditSliderOnChange(this.value);
  });

  creditProkatavoliMinus.addEventListener('click', () =>
    prokatavoliCreditSliderOnChange(
      parseInt(prokatavoliCreditSlider.value) - parseInt(prokatavoliCreditSlider.step)
    )
  );
  creditProkatavoliPlus.addEventListener('click', () =>
    prokatavoliCreditSliderOnChange(
      parseInt(prokatavoliCreditSlider.value) + parseInt(prokatavoliCreditSlider.step)
    )
  );

  creditDoseisMinus.addEventListener('click', () =>
    doseisCreditSliderOnChange(
      parseInt(doseisCreditSlider.value) - parseInt(doseisCreditSlider.step)
    )
  );
  creditDoseisPlus.addEventListener('click', () =>
    doseisCreditSliderOnChange(
      parseInt(doseisCreditSlider.value) + parseInt(doseisCreditSlider.step)
    )
  );

  creditNoVehicleMinus.addEventListener('click', () =>
    noVehicleCreditSliderOnChange(
      parseInt(noVehicleCreditSlider.value) - parseInt(noVehicleCreditSlider.step)
    )
  );
  creditNoVehiclePlus.addEventListener('click', () =>
    noVehicleCreditSliderOnChange(
      parseInt(noVehicleCreditSlider.value) + parseInt(noVehicleCreditSlider.step)
    )
  );

  // doseisCreditSelect.selectedIndex = 9; //12 doseis
}

function initMetrhta() {
  noVehicleMetrhtaSlider.addEventListener('input', e =>
    noVehicleMetrhtaSliderOnChange(e.target.value)
  );

  outputMetrhtaNoVehicle.addEventListener('change', function () {
    if (+this.value > +noVehicleMetrhtaSlider.max) this.value = noVehicleMetrhtaSlider.max;
    if (+this.value < +noVehicleMetrhtaSlider.min) this.value = noVehicleMetrhtaSlider.min;
    if (+this.value) this.value = Math.round(+this.value);
    noVehicleMetrhtaSliderOnChange(this.value);
  });

  metrhtaNoVehicleMinus.addEventListener('click', () =>
    noVehicleMetrhtaSliderOnChange(
      parseInt(noVehicleMetrhtaSlider.value) - parseInt(noVehicleMetrhtaSlider.step)
    )
  );
  metrhtaNoVehiclePlus.addEventListener('click', () =>
    noVehicleMetrhtaSliderOnChange(
      parseInt(noVehicleMetrhtaSlider.value) + parseInt(noVehicleMetrhtaSlider.step)
    )
  );
  document.querySelector('#metrhtaFormDisable').addEventListener('submit', e => e.preventDefault());
}

function initEasyPayTabs() {
  document.querySelectorAll('.easy-pay-tab').forEach(el =>
    el.addEventListener('click', e => {
      userSelections.easyPay.method = getEasyPayMethod(e.target);
      hasResult() && updateBasketSection({ easyPay: true, prokatavoliDoseis: true });

      if (document.querySelector('.easy-pay-with-vehicle-container').style.display === 'none') {
        if (e.target.classList.contains('no-credit-tab')) {
          selectedEasyPaySystemPrice = +noVehicleNoCreditSlider.value;
        } else if (e.target.classList.contains('credit-tab')) {
          selectedEasyPaySystemPrice = +noVehicleCreditSlider.value;
        } else if (e.target.classList.contains('metrhta-tab')) {
          selectedEasyPaySystemPrice = +noVehicleCreditSlider.value;
        }
      }

      if (step2Triggered && !step4Triggered) {
        trigger_easy_pay_step_4({ triggered_via: 'click' });
      }
    })
  );
}

function initEasyPaySystemSelection() {
  document.querySelectorAll('.easy-pay-suggested-system-div').forEach(el =>
    el.addEventListener('click', e => {
      const selectedSystemDiv = e.target.closest('.easy-pay-suggested-system-div');

      userSelections.easyPay.system = getEasyPaySystem(selectedSystemDiv);
      updateBasketSection({ easyPay: true });

      changePriceFontWeight(selectedSystemDiv);

      const priceText = selectedSystemDiv.querySelector('.system-price-easy-pay').textContent;

      const oldSelectedEasyPaySystemPrice = selectedEasyPaySystemPrice;
      selectedEasyPaySystemPrice = parseFloat(priceText.replace('€', ''));
      if (oldSelectedEasyPaySystemPrice === selectedEasyPaySystemPrice) return;

      prokatavoliNoCreditSliderOnChange(prokatavoliNoCreditSlider.value);
      prokatavoliCreditSliderOnChange(prokatavoliCreditSlider.value);
      metrhtaFinalCost.textContent = selectedEasyPaySystemPrice.toFixed(2) + '€';

      calcResult(false);

      const systemTabs = [...getActiveContainer().querySelectorAll('.system-switch')];
      if (el.classList.contains('system-1st-selection')) {
        systemTabs[0].click();
      }
      if (el.classList.contains('system-2nd-selection')) {
        systemTabs[1].click();
      }

      setImgDownloadSectionSrc();

      if (step2Triggered && !step4Triggered) {
        trigger_easy_pay_step_4({ triggered_via: 'click' });
      }
    })
  );
}

function changePriceFontWeight(selectedSystemDiv) {
  if (selectedSystemDiv.classList.contains('system-1st-selection')) {
    [...document.querySelectorAll('.system-1st-selection .system-price-easy-pay')].map(
      el => (el.style.fontWeight = 'bold')
    );
    [...document.querySelectorAll('.system-2nd-selection .system-price-easy-pay')].map(
      el => (el.style.fontWeight = 'normal')
    );
  } else {
    [...document.querySelectorAll('.system-1st-selection .system-price-easy-pay')].map(
      el => (el.style.fontWeight = 'normal')
    );
    [...document.querySelectorAll('.system-2nd-selection .system-price-easy-pay')].map(
      el => (el.style.fontWeight = 'bold')
    );
  }
}

function prokatavoliNoCreditSliderOnChange(value) {
  const floorPrice = Math.floor(selectedEasyPaySystemPrice / 10) * 10;
  prokatavoliNoCreditSlider.max = floorPrice - 500;
  maxProkatavoliNoCreditSliderText.textContent = floorPrice - 500 + '€';

  prokatavoliNoCreditSlider.value = value;
  outputNoCreditProkatavoli.value = prokatavoliNoCreditSlider.value;
  prokatavoliNoCreditCover.style.width = calcCoverWidth(prokatavoliNoCreditSlider) + '%';
  prokatavoliNoCreditChangeMinMaxLabelsWeight();
  noCreditEnapomeinanPoso.textContent = (
    selectedEasyPaySystemPrice - parseInt(prokatavoliNoCreditSlider.value)
  ).toFixed(1);
  configureNoCreditMaxDoseisSlider();

  if (!userSelections.vehicle.suggestions) return;

  // userSelections.easyPay.noCreditSettings.prokatavoli = +prokatavoliNoCreditSlider.value;
  // userSelections.easyPay.noCreditSettings.finalCost = noCreditFinalCost.textContent;

  userSelections.easyPay.noCreditSettings = {
    ...userSelections.easyPay.noCreditSettings,
    prokatavoli: +prokatavoliNoCreditSlider.value,
    finalCost: noCreditFinalCost.textContent,
    monthlyCost: noCreditMonthlyCost.textContent
  };

  updateBasketSection({ prokatavoliDoseis: true });

  if (step2Triggered && !step4Triggered) {
    trigger_easy_pay_step_4({ triggered_via: 'click' });
  }
}

function prokatavoliCreditSliderOnChange(value) {
  const floorPrice = Math.floor(selectedEasyPaySystemPrice / 10) * 10;
  prokatavoliCreditSlider.max = floorPrice - 100;
  maxProkatavoliCreditSliderText.textContent = floorPrice - 100 + '€';

  prokatavoliCreditSlider.value = value;
  outputCreditProkatavoli.value = prokatavoliCreditSlider.value;
  prokatavoliCreditCover.style.width = calcCoverWidth(prokatavoliCreditSlider) + '%';
  prokatavoliCreditChangeMinMaxLabelsWeight();
  creditEnapomeinanPoso.textContent = (
    selectedEasyPaySystemPrice - parseInt(prokatavoliCreditSlider.value)
  ).toFixed(1);
  doseisCreditSliderOnChange(+doseisCreditSlider.value);
  // doseisCreditSelectOnChange(+doseisCreditSelect.value);

  if (!userSelections.vehicle.suggestions) return;
  // userSelections.easyPay.creditSettings.prokatavoli = +prokatavoliCreditSlider.value;
  // userSelections.easyPay.creditSettings.finalCost = creditFinalCost.textContent;

  userSelections.easyPay.creditSettings = {
    ...userSelections.easyPay.creditSettings,
    prokatavoli: +prokatavoliCreditSlider.value,
    finalCost: creditFinalCost.textContent,
    monthlyCost: creditMonthlyCost.textContent
  };
  updateBasketSection({ prokatavoliDoseis: true });

  if (step2Triggered && !step4Triggered) {
    trigger_easy_pay_step_4({ triggered_via: 'click' });
  }
}

function doseisNoCreditSliderOnChange(value) {
  doseisNoCreditSlider.value = value;
  outputNoCreditDoseis.value = doseisNoCreditSlider.value;
  doseisNoCreditCover.style.width = calcCoverWidth(doseisNoCreditSlider) + '%';
  doseisChangeMinMaxLabelsWeight();
  configureNoCreditResults();

  if (!userSelections.vehicle.suggestions) return;
  // userSelections.easyPay.noCreditSettings = { ...userSelections.easyPay.noCreditSettings, doseis: +doseisNoCreditSlider.value };
  // userSelections.easyPay.noCreditSettings.finalCost = noCreditFinalCost.textContent;

  userSelections.easyPay.noCreditSettings = {
    ...userSelections.easyPay.noCreditSettings,
    doseis: +doseisNoCreditSlider.value,
    finalCost: noCreditFinalCost.textContent,
    monthlyCost: noCreditMonthlyCost.textContent
  };
  updateBasketSection({ prokatavoliDoseis: true });

  if (step2Triggered && !step4Triggered) {
    trigger_easy_pay_step_4({ triggered_via: 'click' });
  }
}
function doseisCreditSliderOnChange(value) {
  doseisCreditSlider.value = value;
  outputCreditDoseis.value = doseisCreditSlider.value;
  doseisCreditCover.style.width = calcCoverWidth(doseisCreditSlider) + '%';
  doseisChangeMinMaxLabelsWeight();
  configureCreditResults();

  if (!userSelections.vehicle.suggestions) return;
  // userSelections.easyPay.noCreditSettings = { ...userSelections.easyPay.noCreditSettings, doseis: +doseisNoCreditSlider.value };
  // userSelections.easyPay.noCreditSettings.finalCost = noCreditFinalCost.textContent;

  userSelections.easyPay.creditSettings = {
    ...userSelections.easyPay.creditSettings,
    doseis: +doseisCreditSlider.value,
    finalCost: creditFinalCost.textContent,
    monthlyCost: creditMonthlyCost.textContent
  };
  updateBasketSection({ prokatavoliDoseis: true });

  if (step2Triggered && !step4Triggered) {
    trigger_easy_pay_step_4({ triggered_via: 'click' });
  }
}

// function doseisCreditSelectOnChange(value) {
//   configureCreditResults();
//   if (!userSelections.vehicle.suggestions) return;
//   // userSelections.easyPay.creditSettings = {
//   // 	...userSelections.easyPay.creditSettings,
//   // 	doseis: +doseisCreditSelect.value !== 1 ? +doseisCreditSelect.value : 'Χωρίς Δόσεις'
//   // };
//   // userSelections.easyPay.creditSettings.finalCost = creditFinalCost.textContent;
//   userSelections.easyPay.creditSettings = {
//     ...userSelections.easyPay.creditSettings,
//     doseis: +doseisCreditSelect.value !== 1 ? +doseisCreditSelect.value : 'Χωρίς Δόσεις',
//     finalCost: creditFinalCost.textContent,
//     monthlyCost: creditMonthlyCost.textContent
//   };
//   updateBasketSection({ prokatavoliDoseis: true });

//   if (step2Triggered && !step4Triggered) {
//     trigger_easy_pay_step_4({ triggered_via: 'click' });
//   }
// }

function noVehicleNoCreditSliderOnChange(value) {
  noVehicleNoCreditSlider.value = value;
  outputNoCreditNoVehicle.value = noVehicleNoCreditSlider.value;
  noVehicleNoCreditCover.style.width = calcCoverWidth(noVehicleNoCreditSlider) + '%';
  noVehicleNoCreditChangeMinMaxLabelsWeight();

  selectedEasyPaySystemPrice = +noVehicleNoCreditSlider.value;
  prokatavoliNoCreditSliderOnChange(prokatavoliNoCreditSlider.value);
  // prokatavoliCreditSliderOnChange(prokatavoliCreditSlider.value);
}

function noVehicleCreditSliderOnChange(value) {
  noVehicleCreditSlider.value = value;
  outputCreditNoVehicle.value = noVehicleCreditSlider.value;
  noVehicleCreditCover.style.width = calcCoverWidth(noVehicleCreditSlider) + '%';
  noVehicleCreditChangeMinMaxLabelsWeight();

  selectedEasyPaySystemPrice = +noVehicleCreditSlider.value;
  prokatavoliCreditSliderOnChange(prokatavoliCreditSlider.value);
  // prokatavoliNoCreditSliderOnChange(prokatavoliNoCreditSlider.value);
}
function noVehicleMetrhtaSliderOnChange(value) {
  noVehicleMetrhtaSlider.value = value;
  outputMetrhtaNoVehicle.value = noVehicleMetrhtaSlider.value;
  noVehicleMetrhtaCover.style.width = calcCoverWidth(noVehicleMetrhtaSlider) + '%';
  noVehicleMetrhtaChangeMinMaxLabelsWeight();
  metrhtaFinalCost.textContent = (+noVehicleMetrhtaSlider.value).toFixed(2) + '€';

  selectedEasyPaySystemPrice = +noVehicleMetrhtaSlider.value;
  // prokatavoliMetrhtaSliderOnChange(prokatavoliMetrhtaSlider.value);
}

function prokatavoliNoCreditChangeMinMaxLabelsWeight() {
  maxProkatavoliNoCreditSliderText.style.fontWeight =
    prokatavoliNoCreditSlider.value === prokatavoliNoCreditSlider.max ? 'bold' : 'normal';
  minProkatavoliNoCreditSliderText.style.fontWeight =
    prokatavoliNoCreditSlider.value === prokatavoliNoCreditSlider.min ? 'bold' : 'normal';
}
function prokatavoliCreditChangeMinMaxLabelsWeight() {
  maxProkatavoliCreditSliderText.style.fontWeight =
    prokatavoliCreditSlider.value === prokatavoliCreditSlider.max ? 'bold' : 'normal';
  minProkatavoliCreditSliderText.style.fontWeight =
    prokatavoliCreditSlider.value === prokatavoliCreditSlider.min ? 'bold' : 'normal';
}
function doseisChangeMinMaxLabelsWeight() {
  maxDoseisNoCreditSliderText.style.fontWeight =
    doseisNoCreditSlider.value === doseisNoCreditSlider.max ? 'bold' : 'normal';
  minDoseisNoCreditSliderText.style.fontWeight =
    doseisNoCreditSlider.value === doseisNoCreditSlider.min ? 'bold' : 'normal';
  maxDoseisCreditSliderText.style.fontWeight =
    doseisCreditSlider.value === doseisCreditSlider.max ? 'bold' : 'normal';
  minDoseisCreditSliderText.style.fontWeight =
    doseisCreditSlider.value === doseisCreditSlider.min ? 'bold' : 'normal';
}
function noVehicleNoCreditChangeMinMaxLabelsWeight() {
  maxNoVehicleNoCreditSliderText.style.fontWeight =
    noVehicleNoCreditSlider.value === noVehicleNoCreditSlider.max ? 'bold' : 'normal';
  minNoVehicleNoCreditSliderText.style.fontWeight =
    noVehicleNoCreditSlider.value === noVehicleNoCreditSlider.min ? 'bold' : 'normal';
}
function noVehicleCreditChangeMinMaxLabelsWeight() {
  maxNoVehicleCreditSliderText.style.fontWeight =
    noVehicleCreditSlider.value === noVehicleCreditSlider.max ? 'bold' : 'normal';
  minNoVehicleCreditSliderText.style.fontWeight =
    noVehicleCreditSlider.value === noVehicleCreditSlider.min ? 'bold' : 'normal';
}
function noVehicleMetrhtaChangeMinMaxLabelsWeight() {
  maxNoVehicleMetrhtaSliderText.style.fontWeight =
    noVehicleMetrhtaSlider.value === noVehicleMetrhtaSlider.max ? 'bold' : 'normal';
  minNoVehicleMetrhtaSliderText.style.fontWeight =
    noVehicleMetrhtaSlider.value === noVehicleMetrhtaSlider.min ? 'bold' : 'normal';
}

minProkatavoliNoCreditSliderText.addEventListener('click', e =>
  prokatavoliNoCreditSliderOnChange(prokatavoliNoCreditSlider.min)
);
maxProkatavoliNoCreditSliderText.addEventListener('click', e =>
  prokatavoliNoCreditSliderOnChange(prokatavoliNoCreditSlider.max)
);
minProkatavoliCreditSliderText.addEventListener('click', e =>
  prokatavoliCreditSliderOnChange(prokatavoliCreditSlider.min)
);
maxProkatavoliCreditSliderText.addEventListener('click', e =>
  prokatavoliCreditSliderOnChange(prokatavoliCreditSlider.max)
);

minDoseisNoCreditSliderText.addEventListener('click', e =>
  doseisNoCreditSliderOnChange(doseisNoCreditSlider.min)
);
maxDoseisNoCreditSliderText.addEventListener('click', e =>
  doseisNoCreditSliderOnChange(doseisNoCreditSlider.max)
);
minDoseisCreditSliderText.addEventListener('click', e =>
  doseisCreditSliderOnChange(doseisCreditSlider.min)
);
maxDoseisCreditSliderText.addEventListener('click', e =>
  doseisCreditSliderOnChange(doseisCreditSlider.max)
);

minNoVehicleNoCreditSliderText.addEventListener('click', e =>
  noVehicleNoCreditSliderOnChange(noVehicleNoCreditSlider.min)
);
maxNoVehicleNoCreditSliderText.addEventListener('click', e =>
  noVehicleNoCreditSliderOnChange(noVehicleNoCreditSlider.max)
);
minNoVehicleCreditSliderText.addEventListener('click', e =>
  noVehicleCreditSliderOnChange(noVehicleCreditSlider.min)
);
maxNoVehicleCreditSliderText.addEventListener('click', e =>
  noVehicleCreditSliderOnChange(noVehicleCreditSlider.max)
);
minNoVehicleMetrhtaSliderText.addEventListener('click', e =>
  noVehicleMetrhtaSliderOnChange(noVehicleMetrhtaSlider.min)
);
maxNoVehicleMetrhtaSliderText.addEventListener('click', e =>
  noVehicleMetrhtaSliderOnChange(noVehicleMetrhtaSlider.max)
);

function resetEasyPay() {
  [...document.querySelectorAll('.easy-pay-vehicle-container')].map(
    el => (el.style.display = 'none')
  );
  [...document.querySelectorAll('.easy-pay-with-vehicle-container')].map(
    el => (el.style.display = 'none')
  );
  [...document.querySelectorAll('.easy-pay-no-vehicle-container')].map(
    el => (el.style.display = 'flex')
  );
  [...document.querySelectorAll('.easy-pay-no-vehicle-descr')].map(
    el => (el.style.display = 'flex')
  );

  selectedEasyPaySystemPrice = +noVehicleNoCreditSlider.value;
  noVehicleNoCreditSliderOnChange(noVehicleNoCreditSlider.value);
  noVehicleCreditSliderOnChange(noVehicleCreditSlider.value);
  noVehicleMetrhtaSliderOnChange(noVehicleMetrhtaSlider.value);

  resetLastStep();
}

/* STORAGE */
function initStorage() {
  const storageObj = JSON.parse(preferredStorage.getItem('userSelections'));
  if (storageObj && Object.keys(storageObj.vehicle).length !== 0) {
    userSelections = storageObj;
    populateAndSelectAllOptions(userSelections.vehicle);
  }
}

function populateAndSelectAllOptions(vehicle) {
  let opts = makeSelect.options;
  for (let i = 0; i <= opts.length; i++) {
    if (vehicle.make === opts[i].value) {
      makeSelect.selectedIndex = i;
      break;
    }
  }
  populateYearSelect(vehicle.fetched.fetchedYears);
  opts = yearSelect.options;
  for (let i = 0; i <= opts.length; i++) {
    if (vehicle.year == opts[i].value) {
      yearSelect.selectedIndex = i;
      break;
    }
  }
  populateModelSelect(vehicle.fetched.fetchedModels);
  opts = modelSelect.options;
  for (let i = 0; i <= opts.length; i++) {
    if (vehicle.model === opts[i].value) {
      modelSelect.selectedIndex = i;
      break;
    }
  }
  populateDescriptionSelect(vehicle.fetched.fetchedModelObj);
  opts = descriptionSelect.options;
  // if(opts.length > 2){
  for (let i = 0; i <= opts.length; i++) {
    if (vehicle.description === opts[i].value) {
      descriptionSelect.selectedIndex = i;
      break;
    }
  }
  // }
  suggestedContainers.forEach(cont => (cont.style.display = 'none'));
  showResults(vehicle.fetched.fetchedModelObj);
  calcResult(false);
}

/* STORAGE END */

makeSelect.addEventListener('change', function () {
  modelSelect.disabled = true;
  descriptionSelect.disabled = true;
  modelSelect.innerHTML = '<option value="">Μοντέλο</option>';
  descriptionSelect.innerHTML = '<option value="">Περιγραφή</option>';
  suggestedContainers.forEach(container => {
    container.style.display = 'none';
  });
  showCarMakeStep1(false);
  showGuarantee(false);
  resetCalc();
  resetEasyPay();
  step2Triggered = false;
  calcResult(false);
  updateBasketSection({ resetNoVehicle: true });
  resetProgressSteps();
  togglePulse('.car-pulse', false);
  resetNotConvForm();

  userSelections.vehicle = {};
  delete userSelections.calculator.driveOftenIndex;
  userSelections.easyPay = {};
  saveUserSelections();

  if (!this.value) {
    yearSelect.disabled = true;
    yearSelect.innerHTML = '<option value="">Χρονολογία</option>';
    togglePulse('.car-pulse', true);
    togglePulse('.summary-pulse', false);
    return;
  }
  yearSelect.disabled = false;
  yearSelect.innerHTML = '';
  startLoadingSelect(yearSelect);

  let status;
  fetch(urlYears, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ make: this.value })
  })
    .then(response => {
      status = response.status;
      return response.json();
    })
    .then(data => {
      if (status !== 200) {
        endLoadingSelect(yearSelect);
        yearSelect.innerHTML = `<option value="">Προσπαθήστε ξανά ${data.msg}</option>`;
        console.warn('status = ' + status);
        return;
      }
      fetchedYears = data;
      // sessionStorage.clear(); //reset every time make changes
      // sessionStorage.fetchedYears = JSON.stringify(fetchedYears);

      populateYearSelect(fetchedYears);
      endLoadingSelect(yearSelect);
    })
    .catch(error => {
      endLoadingSelect(yearSelect);
      let errorMsg;
      if (status === 429) errorMsg = 'Πολλές κλήσεις, προσπαθήστε αργότερα....';
      else errorMsg = 'Προσπαθήστε ξανά';
      yearSelect.innerHTML = `<option value="">${errorMsg}</option>`;
      console.error('Error Fetch:', error);
    });
});

function startLoadingSelect(select, triggeredFrom = null, type = null) {
  if (!triggeredFrom) select.classList.add('loading-select');
  else {
    if (triggeredFrom === 'form') {
      document.querySelector('#submitSummaryBtn').value = 'Ετοιμάζουμε την προσφορά σου...';
    }
    if (triggeredFrom === 'basket') {
      if (type === 'download') {
        if (isFacebookBrowser()) {
          document.querySelector('.open-download-form').click();
        } else {
          document.querySelector('.download-summary-basket-descr').innerHTML =
            'Ετοιμάζουμε την<br>προσφορά σου...';
        }
      } else if (type === 'email')
        document.querySelector('.email-summary-basket-descr').innerHTML =
          'Ετοιμάζουμε την<br>προσφορά σου...';
    }
  }
}
function endLoadingSelect(select, triggeredFrom = null, type = null) {
  if (!triggeredFrom) select.classList.remove('loading-select');
  else {
    if (triggeredFrom === 'form') {
      document.querySelector('#submitSummaryBtn').value =
        formType === 'DOWNLOAD' ? 'Κατέβασε και εκτύπωσε!' : 'Πάρε με Email!';
    }
    if (triggeredFrom === 'basket') {
      if (type === 'download')
        document.querySelector('.download-summary-basket-descr').innerHTML =
          'Κατέβασε<br>και εκτύπωσε!';
      else if (type === 'email')
        document.querySelector('.email-summary-basket-descr').innerHTML = 'Πάρε<br>σε email!';
    }
  }
}

function populateModelSelect(fetchedModels) {
  let modelOptionsArray = ['<option value="">Επιλέξτε Μοντέλο</option>'];
  fetchedModels.forEach(model => {
    modelOptionsArray.push(`<option value="${model}">${model}</option>`);
  });

  modelSelect.innerHTML = modelOptionsArray.join('');
  modelSelect.disabled = false;
  modelSelect.focus();

  if (modelOptionsArray.length === 2) {
    modelSelect.selectedIndex = 1;
    modelOnChange(modelSelect.value);
    return;
  }
}

yearSelect.addEventListener('change', e => yearOnChange(e.target.value));
function yearOnChange(value) {
  descriptionSelect.disabled = true;
  descriptionSelect.innerHTML = '<option>Περιγραφή</option>';
  suggestedContainers.forEach(container => {
    container.style.display = 'none';
  });
  showCarMakeStep1(false);
  showGuarantee(false);
  resetCalc();
  resetEasyPay();
  step2Triggered = false;

  calcResult(false);
  updateBasketSection({ resetNoVehicle: true });
  resetProgressSteps();
  togglePulse('.summary-pulse', false);
  resetNotConvForm();

  userSelections.vehicle = {};
  delete userSelections.calculator.driveOftenIndex;
  userSelections.easyPay = {};
  saveUserSelections();

  if (!value) {
    modelSelect.disabled = true;
    modelSelect.innerHTML = '<option value="">Μοντέλο</option>';
    descriptionSelect.innerHTML = '<option value="">Περιγραφή</option>';
    return;
  }

  modelSelect.disabled = false;
  modelSelect.innerHTML = '';
  startLoadingSelect(modelSelect);
  let status;
  fetch(urlModels, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ make: makeSelect.value, year: value })
  })
    .then(response => {
      status = response.status;
      return response.json();
    })
    .then(data => {
      if (status !== 200) {
        endLoadingSelect(modelSelect);
        yearSelect.innerHTML = `<option value="">Προσπαθήστε ξανά ${data.msg}</option>`;
        return;
      }
      fetchedModels = data;

      populateModelSelect(fetchedModels);
      endLoadingSelect(modelSelect);
    })
    .catch(error => {
      endLoadingSelect(modelSelect);
      yearSelect.innerHTML = '<option value="">Προσπαθήστε ξανά</option>';
      console.error('Error Fetch:', error);
    });
}

function populateYearSelect(fetchedYears) {
  let yearOptionsArray = ['<option value="">Επιλέξτε Χρονολογία</option>'];

  fetchedYears.forEach(year => {
    yearOptionsArray.push(`<option value="${year}">${year}</option>`);
  });

  yearSelect.innerHTML = yearOptionsArray.join('');
  yearSelect.disabled = false;
  yearSelect.focus();
  //One option -> auto populate
  if (yearOptionsArray.length === 2) {
    yearSelect.selectedIndex = 1;
    yearOnChange(yearSelect.value);
    return;
  }
}

modelSelect.addEventListener('change', e => modelOnChange(e.target.value));

function modelOnChange(value) {
  suggestedContainers.forEach(container => {
    container.style.display = 'none';
  });
  showCarMakeStep1(false);
  showGuarantee(false);
  resetCalc();
  resetEasyPay();
  step2Triggered = false;

  calcResult(false);
  updateBasketSection({ resetNoVehicle: true });
  resetProgressSteps();
  togglePulse('.summary-pulse', false);
  resetNotConvForm();

  userSelections.vehicle = {};
  delete userSelections.calculator.driveOftenIndex;
  userSelections.easyPay = {};
  saveUserSelections();

  if (!value) {
    descriptionSelect.disabled = true;
    descriptionSelect.innerHTML = '<option value="">Περιγραφή</option>';
    return;
  }
  // sessionStorage.selectedYear = value;

  descriptionSelect.disabled = false;
  descriptionSelect.innerHTML = '';
  startLoadingSelect(descriptionSelect);
  let status;
  fetch(urlDescriptions, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ make: makeSelect.value, year: yearSelect.value, model: value })
  })
    .then(response => {
      status = response.status;
      return response.json();
    })
    .then(data => {
      if (status !== 200) {
        endLoadingSelect(modelSelect);
        descriptionSelect.innerHTML = `<option value="">Προσπαθήστε ξανά ${data.msg}</option>`;
        return;
      }
      fetchedModelObj = data;

      // sessionStorage.selectedVehicles = JSON.stringify(selectedVehicles);

      // descriptionSelect.innerHTML = `<option value="">${
      //   selectedVehicles.isDirect ? 'Κινητήρας' : 'Κύλινδροι'
      // }</option>`;
      populateDescriptionSelect(fetchedModelObj);
      endLoadingSelect(descriptionSelect);
    })
    .catch(error => {
      endLoadingSelect(descriptionSelect);
      descriptionSelect.innerHTML = '<option value="">Προσπαθήστε ξανά</option>';
      console.error('Error Fetch:', error);
    });
}

function populateDescriptionSelect(fetchedModelObj) {
  let optionsArray;

  if (fetchedModelObj.isDirect) {
    optionsArray = ['<option value="">Επιλέξτε Κινητήρα</option>'];
    let engineCodesOptions = [];
    fetchedModelObj.vehicles.forEach(vehicle => {
      vehicle.engineCodes.forEach(code => {
        let convertibleSymbol = vehicle.isConvertible
          ? ' ✔️'
          : vehicle.cylinders <= 4
            ? // ? ' &#9203;'
              ' ⭐'
            : ' &#10060;';
        engineCodesOptions.push(code + convertibleSymbol);
      });
    });
    engineCodesOptions = [...new Set(engineCodesOptions)].sort(
      (a, b) => parseInt(a.split(' ')[0]) - parseInt(b.split(' ')[0])
    );
    engineCodesOptions.forEach(engineCode => {
      let engineCodeValue = engineCode.split(' ');
      engineCodeValue.pop();
      engineCodeValue = engineCodeValue.join(' ');
      optionsArray.push(`<option value="${engineCodeValue}">${engineCode}</option>`);
    });
  } else {
    const filteredVehicles = fetchedModelObj.vehicles.slice();

    if (
      filteredVehicles.length === 1 ||
      (haveSameConsumption(filteredVehicles, { tolerance: 0.5 }) &&
        haveSameEmulators(filteredVehicles) &&
        (filteredVehicles.every(veh => veh.hp <= 180) ||
          filteredVehicles.every(veh => veh.hp > 180)))
    ) {
      optionsArray = ['<option value="">Επιλέξτε Κυλίνδρους</option>'];
      let cylinders = filteredVehicles.map(veh => veh.cylinders);
      cylinders = [...new Set(cylinders)].sort();
      cylinders.forEach(cylinder => {
        optionsArray.push(`<option value="${cylinder}">${cylinder} cyl</option>`);
      });
    } else {
      optionsArray = ['<option value="">Επιλέξτε Ιπποδύναμη</option>'];
      let hpOptions = filteredVehicles.map(veh => veh.hp);
      hpOptions = [...new Set(hpOptions)].sort((a, b) => parseInt(a) - parseInt(b));
      hpOptions.forEach(opt => {
        optionsArray.push(`<option value="${opt}">${opt} HP</option>`);
      });
    }
  }

  descriptionSelect.innerHTML = optionsArray.join('');
  descriptionSelect.disabled = false;
  descriptionSelect.focus();
  //One option -> auto populate
  if (optionsArray.length === 2) {
    descriptionSelect.selectedIndex = 1;
    descriptionOnChange(descriptionSelect.value);
    return;
  }
}

function haveSameConsumption(vehicles, { tolerance }) {
  return vehicles.every(
    veh =>
      Math.abs(parseFloat(veh.consumption[0]) - parseFloat(vehicles[0].consumption[0])) <=
        tolerance &&
      Math.abs(parseFloat(veh.consumption[1]) - parseFloat(vehicles[0].consumption[1])) <=
        tolerance &&
      Math.abs(parseFloat(veh.consumption[2]) - parseFloat(vehicles[0].consumption[2])) <= tolerance
  );
}

function haveSameEmulators(vehicles) {
  const emulators = [];
  vehicles.forEach(veh => {
    if (veh.hasOwnProperty('emulators')) {
      emulators.push(veh.emulators[0]);
    } else {
      emulators.push(null);
    }
  });
  return [...new Set(emulators)].length === 1;
}

descriptionSelect.addEventListener('change', e => descriptionOnChange(e.target.value));

function descriptionOnChange(value) {
  suggestedContainers.forEach(cont => (cont.style.display = 'none'));
  document.querySelector('#car_step1_ai').textContent = '';

  if (!value) {
    showCarMakeStep1(false);
    showGuarantee(false);
    resetCalc();
    resetEasyPay();
    step2Triggered = false;

    calcResult(false);
    updateBasketSection({ resetNoVehicle: true });
    resetProgressSteps();
    togglePulse('.summary-pulse', false);
    resetNotConvForm();

    userSelections.vehicle = {};
    delete userSelections.calculator.driveOftenIndex;
    userSelections.easyPay = {};
    saveUserSelections();

    return;
  }

  showResults(fetchedModelObj);
  if (!getActiveContainer()?.id.includes('notConvertible')) {
    calcResult(false);
  }

  saveUserSelections();

  /* Elevator on Step 2 after vehicle select */
  setTimeout(() => {
    document.querySelector('#vehicle').scrollIntoView({ behavior: 'smooth' });
  }, 100);
}

function configureUserSelectionsAfterResults(firstSystemSelected = true) {
  const activeContainer = getActiveContainer();
  const activeContainerId = activeContainer.id;
  const selectedSystemIndex = firstSystemSelected ? 0 : 1;

  userSelections = {
    ...userSelections,
    vehicle: {
      identification: {
        vehicleValues: {
          make: makeSelect.value,
          year: yearSelect.value,
          model: modelSelect.value,
          description:
            descriptionSelect.value +
            `${
              descriptionSelect.value.length === 1
                ? ' cyl'
                : descriptionSelect.value.includes(' - ')
                  ? ''
                  : ' hp'
            }`,
          makeImgUrl: getMakeImgUrl(makeSelect.value)
        },
        fetchedData: { fetchedYears, fetchedModels, fetchedModelObj },
        foundVehicleObj
      },
      suggestions: {
        containerId: activeContainerId,
        hasResult: activeContainerId.indexOf('notConvertible') === -1,
        systems: getSystemsNamePrice(activeContainer),
        emulators: {
          hasEmulators: hasValidEmulators(foundVehicleObj) || hasUHPII(foundVehicleObj),
          type:
            (hasValidEmulators(foundVehicleObj) || hasUHPII(foundVehicleObj)) && getEmulatorType()
        }
      }
    },
    calculator: {
      ...userSelections.calculator,
      driveOftenIndex: driveOftenIndexValue,
      fuelPricesSelectedIndex: fuelPricesSelect.selectedIndex,
      kmPerYearValue: +document.querySelector('.km-year').value,
      trueConsumption: +document.querySelector('.lt-100km').value,
      gain: userSelections.selectedFuel === 'lpg' ? lpgResult.textContent : cngResult.textContent,
      percentage:
        userSelections.selectedFuel === 'lpg'
          ? lpgPercentageEl.textContent
          : cngPercentageEl.textContent
    }
  };
  if (makeSelect.value === 'ALFA ROMEO') {
    userSelections.vehicle.identification.vehicleValues.makeImgUrl =
      makeImgPrefix + makeImgDict['ALFA ROMEO PNG'];
  }

  if (userSelections.vehicle.suggestions.hasResult) {
    userSelections.easyPay = {
      ...userSelections.easyPay,
      method: getEasyPayMethod(),
      system: {
        name: userSelections.vehicle.suggestions.systems[selectedSystemIndex].name,
        priceWithVAT: selectedEasyPaySystemPrice + '€',
        priceNoVAT: userSelections.vehicle.suggestions.systems.find(
          system =>
            system.name === userSelections.vehicle.suggestions.systems[selectedSystemIndex].name
        ).priceNoVAT,
        systemLogoUrl:
          systemFullKitLogoUrlDict[
            userSelections.vehicle.suggestions.systems[selectedSystemIndex].name
          ].logo[userSelections.selectedFuel],
        systemLogoUrlPng:
          systemFullKitLogoUrlDict[
            userSelections.vehicle.suggestions.systems[selectedSystemIndex].name
          ].pngLogo[userSelections.selectedFuel],
        fullKitUrl:
          systemFullKitLogoUrlDict[
            userSelections.vehicle.suggestions.systems[selectedSystemIndex].name
          ].fullKit[userSelections.selectedFuel],
        cylsDescr:
          systemFullKitLogoUrlDict[
            userSelections.vehicle.suggestions.systems[selectedSystemIndex].name
          ].cylsDescr
      },
      noCreditSettings: getNoCreditSettings(),
      creditSettings: getCreditSettings()
    };

    userSelections.vehicle.suggestions.emulators = {
      ...userSelections.vehicle.suggestions.emulators,
      emulatorText: emulatorTextDict[userSelections.vehicle.suggestions.emulators.type],
      isMandatory: emulatorIsMandatoryDict[userSelections.vehicle.suggestions.emulators.type],
      emulatorPrice: emulatorPriceDict[userSelections.vehicle.suggestions.emulators.type]
    };
    if (
      userSelections.vehicle.suggestions.emulators.hasEmulators &&
      !userSelections.vehicle.suggestions.emulators.isMandatory
    ) {
      userSelections.vehicle.suggestions.emulators.isSelected = emulatorSelected;
    }
  }
}

function waitForStep1ResultAnimations(elements) {
  const animations = [];
  let canInspectAnimations = true;
  elements.forEach(element => {
    if (typeof element.getAnimations !== 'function') {
      canInspectAnimations = false;
      return;
    }
    element.getAnimations().forEach(animation => {
      if (animation.animationName === 'ai-step1-results-appear') {
        animations.push(animation);
      }
    });
  });

  if (!canInspectAnimations) {
    return new Promise(resolve => setTimeout(resolve, 1300));
  }
  if (!animations.length) return Promise.resolve();

  return Promise.all(
    animations.map(
      animation =>
        new Promise(resolve => {
          animation.finished.then(resolve, resolve);
        })
    )
  );
}

function showStep1SelectLockTooltip(select) {
  if (!step1SelectLockTooltip) {
    step1SelectLockTooltip = document.createElement('div');
    step1SelectLockTooltip.className = 'step1-select-lock-tooltip';
    step1SelectLockTooltip.setAttribute('role', 'tooltip');
    step1SelectLockTooltip.textContent =
      'Τα πεδία θα ενεργοποιηθούν ξανά μόλις ολοκληρωθεί η εμφάνιση των αποτελεσμάτων.';
    document.body.appendChild(step1SelectLockTooltip);
  }

  const bounds = select.getBoundingClientRect();
  step1SelectLockTooltip.classList.add('is-visible');
  const centerX = bounds.left + bounds.width / 2;
  const tooltipLeft = Math.max(
    8,
    Math.min(
      centerX - step1SelectLockTooltip.offsetWidth / 2,
      window.innerWidth - step1SelectLockTooltip.offsetWidth - 8
    )
  );
  step1SelectLockTooltip.style.left = `${tooltipLeft}px`;

  const belowTop = bounds.bottom + 8;
  const tooltipTop =
    belowTop + step1SelectLockTooltip.offsetHeight <= window.innerHeight - 8
      ? belowTop
      : Math.max(8, bounds.top - step1SelectLockTooltip.offsetHeight - 8);
  step1SelectLockTooltip.style.top = `${tooltipTop}px`;
}

function hideStep1SelectLockTooltip() {
  step1SelectLockTooltip?.classList.remove('is-visible');
}

function showResults(fetchedModelObj) {
  if (deferredStep1Results) {
    deferredStep1Results.forEach(result => {
      result.element.style.display = result.display;
      result.element.classList.remove(...result.animationClasses);
    });
    deferredStep1Results = null;
  }
  if (deferredStep1SelectStates) {
    hideStep1SelectLockTooltip();
    deferredStep1SelectStates.forEach(({ element, disabled }) => {
      element.disabled = disabled;
    });
    deferredStep1SelectStates = null;
  }

  const years = yearSelect.value;

  resetNotConvForm();

  if (suggestedPricesChanges.length) resetToDefaultPrices();

  if (fetchedModelObj.isDirect) {
    showDirectResults(fetchedModelObj);
  } else if (fetchedModelObj.isMonou) {
    showMonouResults(fetchedModelObj);
  } else {
    showCylinderResults(fetchedModelObj, years);
  }

  const suggestedContainer = getActiveContainer();
  //Always open on first tab
  [...getActiveContainer().querySelectorAll('.system-switch')][0]?.click();
  //Always open on paroxes extras tab
  getActiveContainer().querySelector('.extras-switch-left')?.click();

  userSelections.vehicle.suggestions = {
    ...userSelections.vehicle.suggestions,
    containerId: suggestedContainer.id
  };
  saveUserSelections();

  adjustSectionPaddingsWithResult();

  //If there is a suggestion
  if (
    suggestedContainer &&
    !suggestedContainer.classList.contains(
      `not-convertible-${userSelections.selectedFuel}-container`
    ) &&
    !suggestedContainer.classList.contains('not-convertible-form-container')
  ) {
    showCarMakeStep1(true);
    displayEmulatorInfo(suggestedContainer);

    configureCalculatorAfterSuggestion();
    configureEasyPayAfterSuggestion();
    configureLastStepAfterSuggestion();
    showGuarantee(true);
  } else {
    showCarMakeStep1(false);
    showGuarantee(false);
    resetCalc();
    resetEasyPay();
    updateBasketSection({ resetNoVehicle: true });
    resetProgressSteps();
  }

  configureUserSelectionsAfterResults();

  setImgDownloadSectionSrc();

  if (
    suggestedContainer &&
    !suggestedContainer.classList.contains(
      `not-convertible-${userSelections.selectedFuel}-container`
    ) &&
    !suggestedContainer.classList.contains('not-convertible-form-container')
  ) {
    updateBasketSection({
      vehicle: true,
      calculator: true,
      easyPay: true,
      prokatavoliDoseis: true,
      easyPayMonthlyGain: true
    });
    trigger_car_step_2();
    togglePulse('.summary-pulse', true);
  } else if (suggestedContainer) {
    trigger_not_convertible(
      suggestedContainer.classList.contains('not-convertible-form-container')
    );
  }

  //If there is a suggestion (after configuring userSelections)
  if (
    suggestedContainer &&
    !suggestedContainer.classList.contains(
      `not-convertible-${userSelections.selectedFuel}-container`
    ) &&
    !suggestedContainer.classList.contains('not-convertible-form-container')
  ) {
    const deferResultsUntilAiCompletes = DEFER_STEP1_RESULTS_UNTIL_AI_ANSWER && enableAi;
    const gallery = document.querySelector('.wlc-gallery');
    const guarantee = document.querySelector('.three-year-guarantee');
    const deferredResults = [
      {
        role: 'active-result',
        element: suggestedContainer,
        animationClasses: ['ai-step1-results-reveal']
      },
      {
        element: gallery,
        animationClasses: ['ai-step1-results-reveal', 'ai-step1-results-reveal--gallery']
      },
      {
        element: guarantee,
        animationClasses: [
          'ai-step1-results-reveal',
          isPremiumOffer()
            ? 'ai-step1-results-reveal--after-gallery'
            : 'ai-step1-results-reveal--after-results'
        ]
      }
    ]
      .filter(result => result.element)
      .map(result => ({
        ...result,
        display: result.element.style.display
      }));
    const selectStates = deferResultsUntilAiCompletes
      ? [makeSelect, modelSelect, yearSelect, descriptionSelect].map(element => ({
          element,
          disabled: element.disabled
        }))
      : null;

    if (deferResultsUntilAiCompletes) {
      deferredStep1Results = deferredResults;
      deferredStep1SelectStates = selectStates;
      selectStates.forEach(({ element }) => {
        element.disabled = true;
      });
      deferredResults.forEach(result => {
        result.element.classList.remove(...result.animationClasses);
        result.element.style.display = 'none';
      });
    }

    askAiOnStep1(
      'Μπορεί το αυτοκίνητο μου να γίνει υγραεριοκίνητο;',
      deferResultsUntilAiCompletes
        ? async () => {
            if (deferredStep1Results !== deferredResults) return;
            const revealedElements = [];
            deferredResults.forEach(result => {
              const { element, animationClasses } = result;
              element.style.display = result.display;
              if (getComputedStyle(element).display === 'none') {
                return;
              }
              void element.offsetWidth;
              element.classList.add(...animationClasses);
              revealedElements.push(element);
            });
            await waitForStep1ResultAnimations(revealedElements);
            if (deferredStep1Results !== deferredResults) return;
            deferredStep1Results = null;
            if (deferredStep1SelectStates === selectStates) {
              hideStep1SelectLockTooltip();
              selectStates.forEach(({ element, disabled }) => {
                element.disabled = disabled;
              });
              deferredStep1SelectStates = null;
            }
          }
        : undefined
    );
  }
}

function setImgDownloadSectionSrc() {
  document.querySelector('#imgDownloadSection').src = isPremiumOffer()
    ? 'https://cdn.prod.website-files.com/60362f40a83dcf0034eb880b/68664df10a63bf6cc856ee50_offer-cta.avif'
    : 'https://cdn.prod.website-files.com/60362f40a83dcf0034eb880b/61e547c355b97c69ec69772d_shutterstock_1152719507.avif';

  document.querySelector('.wlc-gallery').style.display = isPremiumOffer() ? 'flex' : 'none';
}

function showGuarantee(show) {
  document.querySelector('.three-year-guarantee').style.display = show ? 'flex' : 'none';
  if (!show) document.querySelector('.wlc-gallery').style.display = 'none';
}
function showCarMakeStep1(show) {
  document.querySelector('.car-make-step1').style.display = show ? 'flex' : 'none';
  document.querySelector('#makeImgStep1').src = getMakeImgUrl(makeSelect.value);
  document.querySelector('#modelNameStep1').textContent =
    `${modelSelect.value} (${yearSelect.value})`;
}

function configureLastStepAfterSuggestion() {
  const modelName = document.querySelector('#modelNameNoCredit').textContent;
  document.querySelector('.finish-step-model').textContent = `${makeSelect.value} ${modelName}`;
}
function resetLastStep() {
  document.querySelector('.finish-step-model').textContent = 'όχημα σου';
}

function adjustSectionPaddingsWithResult() {
  document.querySelector('#vehicle').style.paddingTop = '2%';
  document.querySelector('#vehicle').style.paddingBottom = '2%';
}

function resetToDefaultPrices() {
  suggestedPricesChanges.forEach(priceChange => {
    priceChange.priceEl.innerHTML = priceChange.defaultPrice + '€';
    // + '<span class="vat">+ΦΠΑ</span>';
  });
  suggestedPricesChanges = [];
}

function showDirectResults(fetchedModelObj) {
  const possibleVehicleObjs = [];
  const selectedEngineCode = descriptionSelect.value;
  for (let veh of fetchedModelObj.vehicles) {
    for (let engineCode of veh.engineCodes) {
      if (engineCode === selectedEngineCode) possibleVehicleObjs.push(veh);
    }
  }

  const consumptionsRace = runConsumptionRace(possibleVehicleObjs);
  foundVehicleObj = consumptionsRace[0].veh;

  if (foundVehicleObj.isConvertible) {
    const directSystemDiv = document.querySelector(
      `#suggested-${userSelections.selectedFuel}-${
        userSelections.selectedFuel === 'lpg'
          ? lpgSystemQueryDict[foundVehicleObj.system]
          : cngSystemQueryDict[foundVehicleObj.system]
      }`
    );
    let temp = descriptionSelect.value.split(' - ');
    directSystemDiv.querySelector('.di-engine-code-overlay').textContent =
      temp[1] + ' - ' + temp[0].replace(' ', '');
    directSystemDiv.style.display = 'block';
  } else {
    if (foundVehicleObj.cylinders <= 4) {
      showNotConvertibleFormContainer();
    } else {
      document.querySelector(
        `.not-convertible-${userSelections.selectedFuel}-container`
      ).style.display = 'grid';
    }
  }
}

function showMonouResults(fetchedModelObj) {
  foundVehicleObj = fetchedModelObj.vehicles[0];
  const selectedHp = descriptionSelect.value;
  for (let veh of fetchedModelObj.vehicles) {
    if (veh.hp == selectedHp) {
      foundVehicleObj = veh;
      break;
    }
  }
  document.querySelector(`#suggested-${userSelections.selectedFuel}-monou`).style.display = 'block';
}

function showCylinderResults(fetchedModelObj, years) {
  foundVehicleObj = fetchedModelObj.vehicles[0]; // to be sure

  const descriptionValue = descriptionSelect.value;
  const consumptionsRace = runConsumptionRace(fetchedModelObj.vehicles);

  for (const consumptionObj of consumptionsRace) {
    const vehAttribute =
      descriptionValue.length === 1 ? consumptionObj.veh.cylinders : consumptionObj.veh.hp;
    if (vehAttribute == descriptionValue) {
      foundVehicleObj = consumptionObj.veh;
      break;
    }
  }

  const cyls = foundVehicleObj.cylinders;

  if (foundVehicleObj.hasOwnProperty('emulators') && foundVehicleObj.emulators[0] === 'B8') {
    suggestedSystems = ['C-OBD II 4x2=8cyl'];
    const cobdDiv = document.querySelector(`#suggested-${userSelections.selectedFuel}-cobd-8cyl`);
    cobdDiv.querySelector('.suggested-descr-text').textContent = '4x2 = 8cyl';
    cobdDiv.querySelector('.left-overlay-description').textContent = '4x2 = 8cyl έως 180HP';
    cobdDiv.style.display = 'block';
  } else if (cyls == 5 || cyls == 6) {
    suggestedSystems = ['C-OBD II 6cyl'];
    const cobdDiv = document.querySelector(`#suggested-${userSelections.selectedFuel}-cobd-6cyl`);
    // const cylinderDescrText = getCylinderDescrText();
    // cobdDiv.querySelector('.suggested-descr-text').textContent = '5-6cyl' + cylinderDescrText;
    // cobdDiv.querySelector('.left-overlay-description').textContent = '5-6cyl' + cylinderDescrText;
    cobdDiv.style.display = 'block';
  } else if (cyls == 8) {
    suggestedSystems = ['C-OBD II 8cyl'];
    const cobdDiv = document.querySelector(`#suggested-${userSelections.selectedFuel}-cobd-8cyl`);
    // const cylinderDescrText = getCylinderDescrText();
    // cobdDiv.querySelector('.suggested-descr-text').textContent = '8cyl' + cylinderDescrText;
    // cobdDiv.querySelector('.left-overlay-description').textContent = '8cyl' + cylinderDescrText;
    cobdDiv.style.display = 'block';
  } else if (years <= 1998) {
    if (
      foundVehicleObj.hp > 180 ||
      (foundVehicleObj.hasOwnProperty('emulators') && foundVehicleObj.emulators[0] === 'T')
    ) {
      suggestedSystems = ['Smart ExR'];
      const exrDiv = document.querySelector(`#suggested-${userSelections.selectedFuel}-exr`);
      exrDiv.querySelector('.left-overlay-description').textContent =
        '2-4cyl' + getCylinderDescrText();
      exrDiv.style.display = 'block';
    } else {
      suggestedSystems = ['E-GO'];
      document.querySelector(`#suggested-${userSelections.selectedFuel}-ego`).style.display =
        'block';
    }
  } else if (years >= 1999 && years <= 2004) {
    if (
      foundVehicleObj.hp > 180 ||
      (foundVehicleObj.hasOwnProperty('emulators') && foundVehicleObj.emulators[0] === 'T')
    ) {
      suggestedSystems = ['Smart ExR'];
      const exrDiv = document.querySelector(`#suggested-${userSelections.selectedFuel}-exr`);
      exrDiv.querySelector('.left-overlay-description').textContent =
        '2-4cyl' + getCylinderDescrText();
      exrDiv.style.display = 'block';
    } else {
      suggestedSystems = ['Smart ExR', 'E-GO'];
      const exrEgoDiv = document.querySelector(`#suggested-${userSelections.selectedFuel}-exr-ego`);
      exrEgoDiv.querySelector('.left-overlay-description').textContent =
        '2-4cyl' + getCylinderDescrText();
      exrEgoDiv.style.display = 'block';
    }
  } else if (years >= 2005 && years <= 2013) {
    suggestedSystems = ['C-OBD II', 'Smart ExR'];
    const cobdExrDiv = document.querySelector(`#suggested-${userSelections.selectedFuel}-cobd-exr`);
    cobdExrDiv
      .querySelectorAll('.left-overlay-description')
      .forEach(el => (el.textContent = '2-4cyl' + getCylinderDescrText()));
    cobdExrDiv.style.display = 'block';
  } else {
    suggestedSystems = ['C-OBD II'];
    const cobdDiv = document.querySelector(`#suggested-${userSelections.selectedFuel}-cobd`);
    cobdDiv.querySelector('.left-overlay-description').textContent =
      '2-4cyl' + getCylinderDescrText();
    cobdDiv.style.display = 'block';
  }
}

function runConsumptionRace(vehicles) {
  const consumptionObjs = [];
  vehicles.forEach(veh => {
    consumptionObjs.push({ conSum: veh.consumption.reduce((prev, curr) => prev + curr, 0), veh });
  });
  return consumptionObjs.sort((a, b) => b.conSum - a.conSum);
}

function displayEmulatorInfo(suggestedContainer) {
  //Hide all emulator containers first
  suggestedContainer.querySelectorAll('.info-content-block').forEach(emCont => {
    emCont.style.display = 'none';
  });
  resetCardsFromEmulators(suggestedContainer);

  if (hasValidEmulators(foundVehicleObj) || hasUHPII(foundVehicleObj)) {
    const vehicleEmulatorType = getEmulatorType();

    suggestedContainer.querySelector('.system-content').children.forEach(system => {
      if (isApaitoumenoEmulatorType(vehicleEmulatorType)) {
        const priceEl = system.querySelector(`.suggested-${userSelections.selectedFuel}-price`);
        const defaultPrice = parseInt(priceEl.textContent.split('€')[0]);
        suggestedPricesChanges.push({ priceEl, defaultPrice });
        priceEl.innerHTML = defaultPrice + emulatorPriceDict[vehicleEmulatorType] + '€';
        // +'<span class="vat">+ΦΠΑ</span>';
      } else {
        //init not selected emulator
        [...suggestedContainer.querySelectorAll('.check')].map(
          check => (check.style.display = 'none')
        );
        emulatorSelected = false;
      }

      const emCont = generateEmulatorInfoContentBlock(vehicleEmulatorType, system);
      emCont.querySelector('.info-content').style.maxHeight = '0px';
      emCont.querySelector('.info-content').style.height = 'auto';
      emCont.style.display = 'block';
    });
  }
}

function resetCardsFromEmulators(suggestedContainer) {
  suggestedContainer.querySelector('.system-content').children.forEach(system => {
    if (system.querySelector('.car-img')) {
      system.querySelector('.car-img').style.opacity = 1;
    }
  });
}

function generateEmulatorInfoContentBlock(emulatorType, systemContainer) {
  const emulatorAlreadyThere = systemContainer.querySelector(
    `.info-content-block.emulator-${emulatorType}`
  );
  if (emulatorAlreadyThere) {
    return emulatorAlreadyThere;
  }

  //clone html
  const infoContentBlockToCopy = document.querySelector(
    `.emulator-templates .info-content-block.emulator-${emulatorType}`
  );
  const clone = infoContentBlockToCopy.cloneNode(true);
  // systemContainer.querySelector('.suggested-image-content').appendChild(clone);
  systemContainer.querySelector('.lpg-system-wrap').appendChild(clone);

  //trigger anim
  const infoTriggerLink = clone.querySelector('.info-trigger-link');

  infoTriggerLink.addEventListener('click', () => {
    showEmulatorCardListener(clone, systemContainer);
  });

  const closeBtn = clone.querySelector('.close-info');
  closeBtn.addEventListener('click', () => hideEmulatorCardListener(clone, systemContainer));

  if (isMobile479()) {
    clone.style.width = '100%';
    clone.style.inset = '0% 0% -2% auto';
    clone.querySelector('.info-trigger').style.borderRadius = '20px';
    clone.querySelector('.info-trigger').style.width = '22px';
    clone.querySelector('.info-trigger').style.height = '22px';
  } else {
    clone.style.width = '50%';
    clone.style.inset = '0% 0% 0% auto';
  }

  connectMoreInfoBtn(emulatorType, clone);

  connectCheckboxEmulator(emulatorType, systemContainer);

  return clone;
}

function showEmulatorCardListener(clone, systemContainer) {
  clone.querySelector('.info-content').style.maxHeight = isMobile479() ? '444px' : '420px';
  const car = systemContainer.querySelector('.car-img');
  car.style.transition = 'opacity 0.3s ease';
  car.style.opacity = 0;
}

function hideEmulatorCardListener(clone, systemContainer) {
  clone.querySelector('.info-content').style.maxHeight = '0px';
  const car = systemContainer.querySelector('.car-img');
  car.style.opacity = 1;
}

function connectMoreInfoBtn(emulatorType, clone) {
  if (emulatorType === 't') {
    clone.querySelector('.reducer-info-trigger').addEventListener('click', () => {
      document.querySelector('.reducer-info-overlay').style.display = 'block';
    });
  }
  if (emulatorType === 'f') {
    clone.querySelector('.emulator-info-trigger').addEventListener('click', () => {
      document.querySelector('.emulator-info-overlay').style.display = 'block';
    });
  }
}

function connectCheckboxEmulator(emulatorType, systemContainer) {
  [...systemContainer.querySelectorAll('.check-wrapper')].forEach(wrapper => {
    wrapper.addEventListener('click', e => {
      const emulatorPrice = emulatorPriceDict[emulatorType];
      const suggestedContainer = getActiveContainer();
      const suggestedContainerChecks = [...suggestedContainer.querySelectorAll('.check')];

      emulatorSelected = suggestedContainerChecks[0].style.display !== 'block';

      suggestedContainerChecks.map(
        thisCheck => (thisCheck.style.display = emulatorSelected ? 'block' : 'none')
      );

      suggestedContainer
        .querySelectorAll(`.suggested-${userSelections.selectedFuel}-price`)
        .forEach(priceEl => {
          const prevPriceNumber = +priceEl.textContent.split('€')[0];

          if (emulatorSelected)
            suggestedPricesChanges.push({ priceEl, defaultPrice: prevPriceNumber });

          const newPriceNumber = emulatorSelected
            ? prevPriceNumber + emulatorPrice
            : prevPriceNumber - emulatorPrice;

          priceEl.innerHTML = newPriceNumber + '€';
          // + '<span class="vat">+ΦΠΑ</span>';
        });
      configureEasyPayAfterSuggestion(systemContainer.classList.contains('system-1'));
      configureUserSelectionsAfterResults(systemContainer.classList.contains('system-1'));
      calcResult(false);
      updateBasketSection({
        vehicle: true,
        calculator: true,
        easyPay: true,
        prokatavoliDoseis: true,
        easyPayMonthlyGain: true
      });
    });
  });
}

function hasValidEmulators(vehObj) {
  if (userSelections.selectedFuel === 'lpg') return vehObj.hasOwnProperty('emulators');
  return (
    vehObj.hasOwnProperty('emulators') &&
    cngOnlyEmulatorTypes.indexOf(vehObj.emulators[0].toLowerCase()) !== -1
  );
}

function hasUHPII(vehObj) {
  if (userSelections.selectedFuel === 'cng') return false;
  if (fetchedModelObj.isDirect) return false;
  return vehObj.hp > 180 && vehObj.cylinders <= 4;
}

function getEmulatorType() {
  if (hasUHPII(foundVehicleObj)) {
    if (userSelections.selectedFuel === 'lpg') return foundVehicleObj.hp > 360 ? 'double-hp' : 'hp';
    else return 'hp';
  }
  return foundVehicleObj.emulators[0].toLowerCase();
}

function configureCalculatorAfterSuggestion() {
  document.querySelector('#calcTitle').textContent =
    'Υπολόγισε πόσα θα εξοικονομείς με το αυτοκίνητό σου!';

  document.querySelector('#makeImg').src = getMakeImgUrl(makeSelect.value);
  document.querySelector('#modelName').textContent = `${modelSelect.value} (${yearSelect.value})`;

  document.querySelector('#inConsumption .text-span').innerHTML =
    `(${foundVehicleObj.consumption[0]}L/100km)`;
  document.querySelector('#outConsumption .text-span').innerHTML =
    `(${foundVehicleObj.consumption[1]}L/100km)`;
  document.querySelector('#combinedConsumption .text-span').innerHTML =
    `(${foundVehicleObj.consumption[2]}L/100km)`;

  const consumptionRadios = document.querySelectorAll('.radio-button.w-radio');

  consumptionRadios[0].dataset.cons = foundVehicleObj.consumption[0];
  consumptionRadios[1].dataset.cons = foundVehicleObj.consumption[1];
  consumptionRadios[2].dataset.cons = foundVehicleObj.consumption[2];

  document.querySelector('#calcContainerVehicle').style.display = 'block';

  sliders[1].value = foundVehicleObj.consumption[getDriveOftenIndex()];
  outputs[1].value = sliders[1].value;
  calcCovers[1].style.width = calcCoverWidth(sliders[1]) + '%';

  document.querySelector('.consumption-wrapper').style.display = 'flex';

  [...document.querySelectorAll('.in-consumption')].map(
    el => (el.textContent = foundVehicleObj.consumption[0])
  );
  [...document.querySelectorAll('.out-consumption')].map(
    el => (el.textContent = foundVehicleObj.consumption[1])
  );
  [...document.querySelectorAll('.combined-consumption')].map(
    el => (el.textContent = foundVehicleObj.consumption[2])
  );

  document.querySelector('#consumptionModelNameCalc').textContent =
    `${makeSelect.value} ${modelSelect.value} (${yearSelect.value})`;
  document.querySelector('#consumptionModelNameCalc').classList.add('calc-info-style');

  document.querySelector('.amortization-wrapper').style.display = 'flex';
  document.querySelector('.amortization-add-car').style.display = 'none';
}

function selectDriveOftenRadioInput(index) {
  document
    .querySelectorAll('.radio-button.w-radio input')
    .forEach((radio, i) => (radio.checked = i === index));
  document
    .querySelectorAll('.consumption-radio-input')
    .forEach((radio, i) =>
      i === index
        ? radio.classList.add('w--redirected-checked')
        : radio.classList.remove('w--redirected-checked')
    );
}

function getDriveOftenRadioIndex() {
  let index;
  document.querySelectorAll('.radio-button.w-radio input').forEach((radio, i) => {
    if (radio.checked) {
      index = i;
    }
  });
  return index;
}

function resetCalc() {
  document.querySelector('#calcTitle').innerHTML =
    'Υπολόγισε πόσα θα εξοικονομείς με ένα σύστημα Lovato!';

  document.querySelector('#consumptionModelNameCalc').textContent = 'αυτοκίνητό σας';
  document.querySelector('#consumptionModelNameCalc').classList.remove('calc-info-style');

  document.querySelector('#calcContainerVehicle').style.display = 'none';
  document.querySelector('.consumption-wrapper').style.display = 'none';
  document.querySelector('.amortization-wrapper').style.display = 'none';
  document.querySelector('.amortization-add-car').style.display = 'block';

  sliders[1].value = 8;
  outputs[1].value = 8;
  calcCovers[1].style.width = calcCoverWidth(sliders[1]) + '%';

  if (!getActiveContainer()) {
    document.querySelector('#vehicle').style.paddingTop = '0%';
    document.querySelector('#vehicle').style.paddingBottom = '0%';
  }
}

document.querySelectorAll('.radio-button.w-radio input').forEach(el => {
  el.addEventListener('change', e => {
    const consumptionLabelWithData = e.target.closest('.radio-button.w-radio');

    document
      .querySelectorAll('.radio-button.w-radio .consumption-choice')
      .forEach(el => (el.style.fontWeight = 'normal')); //DEBUG!!
    consumptionLabelWithData.querySelector('.consumption-choice').style.fontWeight = 'bold';

    sliders[1].value = consumptionLabelWithData.dataset.cons;
    outputs[1].value = consumptionLabelWithData.dataset.cons;
    calcCovers[1].style.width = calcCoverWidth(sliders[1]) + '%';
    calcResult();

    userSelections.calculator.driveOftenIndex = getDriveOftenIndex();
    updateBasketSection({ calculator: true });
  });
});

function getDriveOftenIndex() {
  let index = 2;
  [...document.querySelectorAll('.radio-button.w-radio input')].forEach((el, i) => {
    if (el.checked) index = i;
  });
  driveOftenIndexValue = index;
  return index;
}

function getSystemsNamePrice(activeContainer) {
  const names = systemNamesFromIdDict[activeContainer.id];
  const prices = [
    ...activeContainer.querySelectorAll(`.suggested-${userSelections.selectedFuel}-price`)
  ].map(priceEl => priceEl.textContent);

  const array = [];
  names.forEach((name, i) => array.push({ name, priceNoVAT: prices[i] + ' + ΦΠΑ' }));
  return array;
}

function getEasyPayMethod(target) {
  if (!Object.keys(userSelections.vehicle).length) return;
  let tabEl;
  if (target) {
    tabEl = target.closest('.easy-pay-tab');
  } else {
    tabEl = [...document.querySelectorAll('.easy-pay-tab')].find(tab =>
      tab.classList.contains('w--current')
    );
  }
  if (tabEl.classList.contains('no-credit-tab')) {
    return 'Χωρίς πιστωτική κάρτα';
  } else if (tabEl.classList.contains('credit-tab')) {
    return 'Με πιστωτική κάρτα';
  } else if (tabEl.classList.contains('metrhta-tab')) {
    return 'Μετρητά';
  }
}

function getEasyPaySystem(selectedSystemDiv) {
  if (!userSelections.vehicle.suggestions.systems) return;

  const name = selectedSystemDiv.classList.contains('system-1st-selection')
    ? userSelections.vehicle.suggestions.systems[0].name
    : userSelections.vehicle.suggestions.systems[1].name;

  const priceWithVAT = selectedSystemDiv.querySelector('.system-price-easy-pay').textContent;
  const priceNoVAT = userSelections.vehicle.suggestions.systems.find(
    system => system.name === name
  ).priceNoVAT;
  const systemLogoUrl = systemFullKitLogoUrlDict[name].logo[userSelections.selectedFuel];
  // console.log({ name, systemLogoUrl });
  const systemLogoUrlPng = systemFullKitLogoUrlDict[name].pngLogo[userSelections.selectedFuel];
  const fullKitUrl = systemFullKitLogoUrlDict[name].fullKit[userSelections.selectedFuel];
  const cylsDescr = systemFullKitLogoUrlDict[name].cylsDescr;

  return { name, priceWithVAT, priceNoVAT, systemLogoUrl, systemLogoUrlPng, fullKitUrl, cylsDescr };
}

function getNoCreditSettings() {
  if (!userSelections.vehicle.suggestions.systems) return;
  return {
    prokatavoli: +prokatavoliNoCreditSlider.value,
    doseis: +doseisNoCreditSlider.value,
    finalCost: noCreditFinalCost.textContent,
    monthlyCost: noCreditMonthlyCost.textContent
  };
}

function getCreditSettings() {
  if (!userSelections.vehicle.suggestions.systems) return;
  return {
    prokatavoli: +prokatavoliCreditSlider.value,
    // doseis: +doseisCreditSelect.value,
    doseis: +doseisCreditSlider.value,
    finalCost: creditFinalCost.textContent,
    monthlyCost: creditMonthlyCost.textContent
  };
}

function getCylinderDescrText() {
  if (userSelections.selectedFuel === 'cng') return '';

  const hp = foundVehicleObj.hasOwnProperty('hp')
    ? foundVehicleObj.hp
    : Number(foundVehicleObj.engineCodes[0].split(' ')[0]);
  return hp <= 180 ? ' έως 180HP' : hp <= 360 ? ' έως 360HP' : ' άνω των 360HP';
}

function configureEasyPayAfterSuggestion(firstSystemSelected = true) {
  configureModelEasyPay();
  configureSystemsEasyPay(firstSystemSelected);
  configureNoCreditSliders();
  configureCreditSliders();
  configureNoCreditResults();
  configureCreditResults();
  configureMetrhtaResults();
  doseisNoCreditSliderOnChange(doseisNoCreditSlider.max); //init on max
}

function configureModelEasyPay() {
  const makeImgSrc = document.querySelector('#makeImg').src;
  const modelNameText = document.querySelector('#modelName').textContent;
  document.querySelector('#makeImgNoCredit').src = makeImgSrc;
  document.querySelector('#makeImgCredit').src = makeImgSrc;
  document.querySelector('#makeImgMetrhta').src = makeImgSrc;
  document.querySelector('#modelNameNoCredit').textContent = modelNameText;
  document.querySelector('#modelNameCredit').textContent = modelNameText;
  document.querySelector('#modelNameMetrhta').textContent = modelNameText;

  [...document.querySelectorAll('.easy-pay-vehicle-container')].map(
    el => (el.style.display = 'flex')
  );
  [...document.querySelectorAll('.easy-pay-with-vehicle-container')].map(
    el => (el.style.display = 'flex')
  );
  [...document.querySelectorAll('.easy-pay-no-vehicle-container')].map(
    el => (el.style.display = 'none')
  );
  [...document.querySelectorAll('.easy-pay-no-vehicle-descr')].map(
    el => (el.style.display = 'none')
  );
}

function configureSystemsEasyPay(firstSystemSelected = true) {
  const activeContainer = getActiveContainer();
  const systemLogoSrcs = [...activeContainer.querySelectorAll('.system-logo')].map(el => el.src);
  const systemLogoCreditEls = document.querySelectorAll('.system-logo-credit');
  const systemPriceCreditEls = document.querySelectorAll('.system-price-easy-pay');
  const suggestedPrices = [
    ...activeContainer.querySelectorAll(`.suggested-${userSelections.selectedFuel}-price`)
  ].map(el => el.textContent.split('€')[0] * VAT + '€');

  systemLogoCreditEls.forEach(
    (el, i) => (el.src = systemLogoSrcs[systemLogoSrcs.length === 1 ? 0 : i % 2])
  );
  systemPriceCreditEls.forEach(
    (el, i) => (el.textContent = suggestedPrices[systemLogoSrcs.length === 1 ? 0 : i % 2])
  );

  if (systemLogoSrcs.length === 2) {
    [...document.querySelectorAll('.easy-pay-first-suggestion-text')].map(
      el => (el.textContent = 'Η ΙΔΑΝΙΚΟΤΕΡΗ ΠΡΟΤΑΣΗ ΜΑΣ')
    );
    [...document.querySelectorAll('.easy-pay-second-suggestion')].map(
      el => (el.style.display = 'block')
    );
  } else {
    [...document.querySelectorAll('.easy-pay-first-suggestion-text')].map(
      el => (el.textContent = 'ΠΡΟΤΑΣΗ ΣΥΣΤΗΜΑΤΟΣ')
    );
    [...document.querySelectorAll('.easy-pay-second-suggestion')].map(
      el => (el.style.display = 'none')
    );
  }

  //CSS for easy pay di system img
  cssEasyPayDISystem();

  //Clicking easy pay system
  const selectedSystemTxt = firstSystemSelected ? '1st' : '2nd';
  const otherSystemText = firstSystemSelected ? '2nd' : '1st';
  [...document.querySelectorAll(`.system-${selectedSystemTxt}-selection .suggested-system`)].map(
    el => (el.style.backgroundColor = 'rgba(132, 184, 211, 0.34)')
  );
  [...document.querySelectorAll(`.system-${otherSystemText}-selection .suggested-system`)].map(
    el => (el.style.backgroundColor = 'rgba(241, 241, 241)')
  );
  [...document.querySelectorAll(`.system-${selectedSystemTxt}-selection .system-checkmark`)].map(
    el => (el.style.display = 'block')
  );
  [...document.querySelectorAll(`.system-${otherSystemText}-selection .system-checkmark`)].map(
    el => (el.style.display = 'none')
  );
  changePriceFontWeight(document.querySelector(`.system-${selectedSystemTxt}-selection`));

  selectedEasyPaySystemPrice = +document
    .querySelector(`.system-price-easy-pay._${selectedSystemTxt}`)
    .textContent.replace('€', '');
}

function cssEasyPayDISystem() {
  if (
    userSelections.selectedFuel === 'lpg'
      ? fetchedModelObj.isDirect && foundVehicleObj.system !== '604701308'
      : fetchedModelObj.isDirect &&
        (foundVehicleObj.system === '604701574' || foundVehicleObj.system === '604701559')
  ) {
    [...document.querySelectorAll('.system-logo-credit')].map(el => (el.style.height = '35px'));
    [...document.querySelectorAll('.suggested-system')].map(el => (el.style.minWidth = '180px'));
  } else {
    [...document.querySelectorAll('.system-logo-credit')].map(el => (el.style.height = '21px'));
    [...document.querySelectorAll('.suggested-system')].map(el => (el.style.minWidth = '165px'));
  }
}

function configureNoCreditSliders() {
  const floorPrice = Math.floor(selectedEasyPaySystemPrice / 10) * 10;

  prokatavoliNoCreditSlider.max = floorPrice - 500;
  maxProkatavoliNoCreditSliderText.textContent = floorPrice - 500 + '€';

  prokatavoliNoCreditCover.style.width = calcCoverWidth(prokatavoliNoCreditSlider) + '%';
  doseisNoCreditCover.style.width = calcCoverWidth(doseisNoCreditSlider) + '%';
  outputNoCreditProkatavoli.value = prokatavoliNoCreditSlider.value;
  outputNoCreditDoseis.value = doseisNoCreditSlider.value;

  noCreditEnapomeinanPoso.textContent = (
    selectedEasyPaySystemPrice - parseInt(prokatavoliNoCreditSlider.value)
  ).toFixed(1);

  configureNoCreditMaxDoseisSlider();
}

function configureCreditSliders() {
  const floorPrice = Math.floor(selectedEasyPaySystemPrice / 10) * 10;
  prokatavoliCreditSlider.max = floorPrice - 100;
  maxProkatavoliCreditSliderText.textContent = floorPrice - 100 + '€';

  prokatavoliCreditCover.style.width = calcCoverWidth(prokatavoliCreditSlider) + '%';
  doseisCreditCover.style.width = calcCoverWidth(doseisCreditSlider) + '%';
  outputCreditProkatavoli.value = prokatavoliCreditSlider.value;
  outputNoCreditDoseis.value = doseisNoCreditSlider.value;

  creditEnapomeinanPoso.textContent = (
    selectedEasyPaySystemPrice - parseInt(prokatavoliCreditSlider.value)
  ).toFixed(1);
}

function configureNoCreditMaxDoseisSlider() {
  const noCreditEnapomeinanPosoFloat = parseFloat(noCreditEnapomeinanPoso.textContent);
  let monthlyCost,
    doseisNum = 6;

  do {
    monthlyCost = -PMT(noCreditInterest / 100 / 12, doseisNum, noCreditEnapomeinanPosoFloat);
    doseisNum++;
  } while (monthlyCost > 30);

  let maxDoseis = doseisNum - 2;
  if (maxDoseis > 36) maxDoseis = 36;
  doseisNoCreditSlider.max = maxDoseis;
  maxDoseisNoCreditSliderText.textContent = maxDoseis + ' μήνες';
  if (parseInt(doseisNoCreditSlider.value) >= maxDoseis) doseisNoCreditSliderOnChange(maxDoseis);
  else doseisNoCreditSliderOnChange(doseisNoCreditSlider.value);
}

function configureNoCreditResults() {
  const doseisNoCreditSliderValueInt = +doseisNoCreditSlider.value;
  const prokatavoliNoCreditSliderValueInt = +prokatavoliNoCreditSlider.value;

  const monthlyCost = -PMT(
    noCreditInterest / 100 / 12,
    doseisNoCreditSliderValueInt,
    +noCreditEnapomeinanPoso.textContent
  );
  noCreditMonthlyCost.textContent = monthlyCost.toFixed(2) + '€';

  configureEasyPayMonthlyGain();

  noCreditFinalCost.textContent =
    (monthlyCost * doseisNoCreditSliderValueInt + prokatavoliNoCreditSliderValueInt).toFixed(2) +
    '€';
}

function configureCreditResults() {
  // const doseisCreditSelectValueInt = +doseisCreditSelect.value;
  const doseisCreditSliderValueInt = +doseisCreditSlider.value;
  const prokatavoliCreditSliderValueInt = +prokatavoliCreditSlider.value;

  const monthlyCost = getCreditMonthlyCost(
    +creditEnapomeinanPoso.textContent,
    doseisCreditSliderValueInt
    // doseisCreditSelectValueInt
  );
  creditMonthlyCost.textContent = monthlyCost.toFixed(2) + '€';

  configureEasyPayMonthlyGain();

  creditFinalCost.textContent =
    (
      Math.round(
        (monthlyCost * doseisCreditSliderValueInt + prokatavoliCreditSliderValueInt) * 10
      ) / 10
    ).toFixed(2) + '€';
}

function configureMetrhtaResults() {
  metrhtaFinalCost.textContent = selectedEasyPaySystemPrice.toFixed(2) + '€';
}

function configureEasyPayMonthlyGain() {
  const fuelResult = userSelections.selectedFuel === 'lpg' ? lpgResult : cngResult;
  let monthlyGain = parseFloat(fuelResult.textContent.replace('€', ''));
  if (!perMonthCheckbox.checked) monthlyGain /= 12;

  noCreditMonthlyGain.textContent = monthlyGain.toFixed(2) + '€';
  creditMonthlyGain.textContent = noCreditMonthlyGain.textContent;
  metrhtaYearlyGain.textContent = (monthlyGain * 12).toFixed(2) + '€';
}

function PMT(interestPerMonth, doseis, cost) {
  let pmt, pvif;

  if (interestPerMonth === 0) return -cost / doseis;

  pvif = Math.pow(1 + interestPerMonth, doseis);
  pmt = (-interestPerMonth * (cost * pvif)) / (pvif - 1);

  return pmt;
}

function getCreditMonthlyCost(poso, doseis) {
  // if (doseis <= 6) {
  //   return Math.round((poso / doseis) * 100) / 100;
  // }

  let posoEksoflisis =
    (poso / doseis) *
    0.982 *
    ((1 - 1 / Math.pow(1 + creditInterest / 100 / 12, doseis)) / (creditInterest / 100 / 12));
  posoEksoflisis = Math.round(posoEksoflisis * 100) / 100;
  let posostoKostous = (poso - posoEksoflisis) / poso;
  posostoKostous = Math.round(posostoKostous * 10000) / 10000;
  let syntelesthsVAT = (VAT - 1) / VAT;
  let syntelesthsEpibarinshs = (1 - syntelesthsVAT) / (1 - syntelesthsVAT - posostoKostous);
  syntelesthsEpibarinshs = Math.round(syntelesthsEpibarinshs * 10000) / 10000;
  let telikhTimh = syntelesthsEpibarinshs * poso;
  telikhTimh = Math.round(telikhTimh * 100) / 100;
  let monthlyCost = telikhTimh / doseis;
  monthlyCost = Math.round(monthlyCost * 100) / 100;
  return monthlyCost;
}

function getActiveContainer() {
  if (deferredStep1Results) {
    const activeDeferredResult = deferredStep1Results.find(
      result => result.role === 'active-result'
    );
    if (activeDeferredResult) return activeDeferredResult.element;
  }

  return [...suggestedContainers].filter(
    container => container.style.display !== 'none' && container.style.display
  )[0];
}

/* System Identification END */

/* Basket */
function updateBasketSection(sections) {
  if (sections.selectedFuel) {
    if (userSelections.selectedFuel === 'lpg') {
      document.querySelector('.lpg-btn-basket').style.display = 'block';
      document.querySelector('.cng-btn-basket').style.display = 'none';
    } else {
      document.querySelector('.lpg-btn-basket').style.display = 'none';
      document.querySelector('.cng-btn-basket').style.display = 'block';
    }
  }

  // if (!hasResult()) return;
  if (sections.vehicle) {
    notificationIconBasket.style.display = 'flex';
    document.querySelector('#makeImgBasket').src = document.querySelector('#makeImg').src;
    document.querySelector('#modelNameBasket').textContent =
      document.querySelector('#modelName').textContent;
    document.querySelector('.vehicle-divider-basket').style.display = 'block';
    document.querySelector('.vehicle-container-basket').style.display = 'flex';

    document.querySelector('.suggested-system-text-basket').textContent =
      userSelections.vehicle.suggestions.systems.length > 1
        ? 'Ιδανικότερη πρόταση:'
        : 'Πρόταση συστήματος:';

    document.querySelector('.suggested-system-name-basket').textContent =
      userSelections.vehicle.suggestions.systems[0].name;
    document.querySelector('.easy-pay-system-name-basket').textContent =
      userSelections.vehicle.suggestions.systems[0].name;
    document.querySelector('.suggested-system-price-basket').textContent =
      userSelections.vehicle.suggestions.systems[0].priceNoVAT;

    document.querySelector('.suggestion-container-basket').style.display = 'block';
    document.querySelector('.calculator-container-basket').style.display = 'block';
    document.querySelector('.easy-pay-container-basket').style.display = 'block';

    if (userSelections.vehicle.suggestions.emulators.hasEmulators) {
      if (
        userSelections.vehicle.suggestions.emulators.isMandatory ||
        userSelections.vehicle.suggestions.emulators.isSelected
      ) {
        document.querySelector('.emulator-const-text-basket').textContent =
          userSelections.vehicle.suggestions.emulators.emulatorText;
        document.querySelector('.emulator-const-basket').style.display = 'flex';
        document.querySelector('.emulator-let-basket').style.display = 'none';
      } else {
        document.querySelector('.emulator-let-text-basket').textContent =
          userSelections.vehicle.suggestions.emulators.emulatorText +
          ` (+${userSelections.vehicle.suggestions.emulators.emulatorPrice}€)`;
        document.querySelector('.emulator-const-basket').style.display = 'none';
        document.querySelector('.emulator-let-basket').style.display = 'flex';
      }
    } else {
      document.querySelector('.emulator-const-basket').style.display = 'none';
      document.querySelector('.emulator-let-basket').style.display = 'none';
    }
  }

  if (sections.resetNoVehicle) {
    notificationIconBasket.style.display = 'none';
    document.querySelector('.vehicle-divider-basket').style.display = 'none';
    document.querySelector('.vehicle-container-basket').style.display = 'none';

    document.querySelector('.suggestion-container-basket').style.display = 'none';
    document.querySelector('.calculator-container-basket').style.display = 'none';
    document.querySelector('.easy-pay-container-basket').style.display = 'none';
  }

  if (sections.calculator) {
    document.querySelector('.drive-often-text-basket').textContent =
      userSelections.calculator.driveOftenIndex === 0
        ? 'Εντός πόλης'
        : userSelections.calculator.driveOftenIndex === 1
          ? 'Εκτός πόλης'
          : 'Μικτά';
    document.querySelector('.fuel-place-basket').textContent =
      fuelPricesSelect.options[fuelPricesSelect.selectedIndex].innerHTML;
    document.querySelector('.km-per-year-text-basket').textContent =
      userSelections.calculator.kmPerYearValue + ' km';

    document.querySelector('.gain-label-basket').textContent = userSelections.calculator
      .perMonthCheckbox
      ? 'Μηνιαίο όφελος:'
      : 'Ετήσιο όφελος:';
    document.querySelector('.gain-text-basket').textContent = userSelections.calculator.gain;
    document.querySelector('.percentage-text-basket').textContent =
      userSelections.calculator.percentage;
  }

  if (!userSelections.vehicle.suggestions) return;

  if (sections.easyPay) {
    document.querySelector('.easy-pay-method-basket').textContent = userSelections.easyPay.method;
    document.querySelector('.suggested-system-name-basket').textContent =
      userSelections.easyPay.system.name;
    document.querySelector('.easy-pay-system-name-basket').textContent =
      userSelections.easyPay.system.name;
    document.querySelector('.easy-pay-system-vat-basket').textContent =
      userSelections.easyPay.system.priceWithVAT;

    document.querySelector('.suggested-system-text-basket').textContent =
      userSelections.easyPay.system.name === userSelections.vehicle.suggestions.systems[0].name
        ? 'Ιδανικότερη πρόταση:'
        : 'Οικονομικότερη πρόταση:';

    const systemIndex =
      userSelections.easyPay.system.name === userSelections.vehicle.suggestions.systems[0].name
        ? 0
        : 1;
    document.querySelector('.suggested-system-price-basket').textContent =
      userSelections.vehicle.suggestions.systems[systemIndex].priceNoVAT;
  }

  if (hasResult() && sections.prokatavoliDoseis) {
    if (userSelections.easyPay.method === 'Χωρίς πιστωτική κάρτα') {
      document.querySelector('.easy-pay-prokatavoli-basket').textContent =
        userSelections.easyPay.noCreditSettings.prokatavoli + '€';
      document.querySelector('.easy-pay-doseis-basket').textContent =
        userSelections.easyPay.noCreditSettings.doseis;
      document.querySelector('.easy-pay-final-cost-basket').textContent =
        userSelections.easyPay.noCreditSettings.finalCost;
      document.querySelector('.easy-pay-monthly-cost-basket').textContent =
        userSelections.easyPay.noCreditSettings.monthlyCost;

      [...document.querySelectorAll('.not-needed-row-metrhta-basket')].map(
        el => (el.style.display = 'flex')
      );
      [...document.querySelectorAll('.needed-row-metrhta-basket')].map(
        el => (el.style.display = 'none')
      );
    } else if (userSelections.easyPay.method === 'Με πιστωτική κάρτα') {
      document.querySelector('.easy-pay-prokatavoli-basket').textContent =
        userSelections.easyPay.creditSettings.prokatavoli + '€';
      document.querySelector('.easy-pay-doseis-basket').textContent =
        userSelections.easyPay.creditSettings.doseis;
      document.querySelector('.easy-pay-final-cost-basket').textContent =
        userSelections.easyPay.creditSettings.finalCost;
      document.querySelector('.easy-pay-monthly-cost-basket').textContent =
        userSelections.easyPay.creditSettings.monthlyCost;
      [...document.querySelectorAll('.not-needed-row-metrhta-basket')].map(
        el => (el.style.display = 'flex')
      );
      [...document.querySelectorAll('.needed-row-metrhta-basket')].map(
        el => (el.style.display = 'none')
      );
    } else if (userSelections.easyPay.method === 'Μετρητά') {
      document.querySelector('.easy-pay-final-cost-basket').textContent =
        userSelections.easyPay.system.priceWithVAT;
      document.querySelector('.easy-pay-yearly-gain').textContent = userSelections.calculator
        .perMonthCheckbox
        ? (+userSelections.calculator.gain.replace('€', '') * 12).toFixed(2) + '€'
        : userSelections.calculator.gain;
      [...document.querySelectorAll('.not-needed-row-metrhta-basket')].map(
        el => (el.style.display = 'none')
      );
      [...document.querySelectorAll('.needed-row-metrhta-basket')].map(
        el => (el.style.display = 'flex')
      );
    }
  }
  if (sections.easyPayMonthlyGain) {
    document.querySelector('.easy-pay-monthly-gain-basket').textContent = perMonthCheckbox.checked
      ? userSelections.calculator.gain
      : Math.round((userSelections.calculator.gain.replace('€', '') / 12) * 100) / 100 + '€';
  }
}

function isApaitoumenoEmulatorType(type) {
  return apaitoumenaEmulatorTypes.indexOf(type) !== -1;
}

/* Basket END */

/* Calculator */
// let lpgConsumption = 1.15; //15% more than petrol (direct => 1.28)
// let cngConsumption = -0.444; //44,44% less than petrol

const sliders = document.querySelectorAll('.range-slider-calc');
const outputs = document.querySelectorAll('.calc-output');
const lpgResult = document.querySelector('#lpg-result');
const cngResult = document.querySelector('#cng-result');
const lpgPercentageEl = document.querySelector('#lpg-percentage');
const cngPercentageEl = document.querySelector('#cng-percentage');
const petrolCost = document.querySelector('#petrolCost');
const lpgCost = document.querySelector('#lpgCost');
const cngCost = document.querySelector('#cngCost');
const perMonthCheckbox = document.querySelector('#perMonthCheckbox');
const costLabels = document.querySelectorAll('.cost-label');
const lpgResultLabel = document.querySelector('#lpg-result-label');
const cngResultLabel = document.querySelector('#cng-result-label');
let fuelPrices;
const calcCovers = document.querySelectorAll('.calc-cover');

sliders.forEach((slider, i) => {
  outputs[i].value = slider.value;
  calcCovers[i].style.width = calcCoverWidth(slider) + '%';

  slider.addEventListener('input', () => {
    outputs[i].value = slider.value;
    calcCovers[i].style.width = calcCoverWidth(slider) + '%';
    calcResult();
  });
  outputs[i].addEventListener('input', function () {
    slider.value = this.value;
    calcCovers[i].style.width = calcCoverWidth(slider) + '%';
    calcResult();
  });
});

perMonthCheckbox.addEventListener('change', function () {
  calcResult();
});

let lpgConsumption, cngConsumption;
let lpgGain, cngGain, lpgExpenses, cngExpenses, petrolExpenses;

function calcResult(allowedToTrigger = true) {
  const selectedVehicleIsDirect = hasResult() && fetchedModelObj.isDirect;

  lpgConsumption = selectedVehicleIsDirect ? 1.28 : 1.15;
  cngConsumption = selectedVehicleIsDirect ? -0.24 : -0.444;

  let petrolCostPerMonth, lpgCostPerMonth, cngCostPerMonth;

  const ltPer100Km = parseFloat(document.querySelector('.lt-100km').value);
  const kmPerYear = parseInt(document.querySelector('.km-year').value);
  const petrolPrice = parseFloat(document.querySelector('.petrol-price').value);
  const lpgPrice = parseFloat(document.querySelector('.lpg-price').value);
  const cngPrice = parseFloat(document.querySelector('.cng-price').value);

  petrolCostPerMonth = (ltPer100Km * kmPerYear * petrolPrice) / (100 * 12); // €/month

  lpgCostPerMonth = (ltPer100Km * lpgConsumption * kmPerYear * lpgPrice) / (100 * 12);
  cngCostPerMonth = (ltPer100Km * (cngConsumption + 1) * kmPerYear * cngPrice) / (100 * 12);

  const lpgPercentageValue = (100 * (petrolCostPerMonth - lpgCostPerMonth)) / petrolCostPerMonth;
  const cngPercentageValue = (100 * (petrolCostPerMonth - cngCostPerMonth)) / petrolCostPerMonth;
  const activeContainer = getActiveContainer();

  if (!perMonthCheckbox.checked) {
    costLabels.forEach(label => (label.textContent = 'Ετήσια Έξοδα:'));
    lpgResultLabel.textContent = 'Ετήσιο όφελος';
    cngResultLabel.textContent = 'Ετήσιο όφελος';

    petrolExpenses = +(petrolCostPerMonth * 12).toFixed(1);
    lpgExpenses = +(lpgCostPerMonth * 12).toFixed(1);
    cngExpenses = +(cngCostPerMonth * 12).toFixed(1);

    petrolCost.textContent = petrolExpenses.toFixed(1) + '€';
    lpgCost.textContent = lpgExpenses.toFixed(1) + '€';
    cngCost.textContent = cngExpenses.toFixed(1) + '€';

    lpgGain = +((petrolCostPerMonth - lpgCostPerMonth) * 12).toFixed(2);

    lpgResult.textContent = lpgGain.toFixed(2) + '€';
    lpgPercentageEl.textContent = lpgPercentageValue.toFixed(1) + '%';

    cngGain = +((petrolCostPerMonth - cngCostPerMonth) * 12).toFixed(2);

    cngResult.textContent = cngGain.toFixed(2) + '€';
    cngPercentageEl.textContent = cngPercentageValue.toFixed(1) + '%';

    if (activeContainer) {
      configureAmortizationInMonths((lpgGain / 12).toFixed(1));
    }

    userSelections.calculator.perMonthCheckbox = false;
  } else {
    costLabels.forEach(label => (label.textContent = 'Μηνιαία Έξοδα:'));
    lpgResultLabel.textContent = 'Μηνιαίο όφελος';
    cngResultLabel.textContent = 'Μηνιαίο όφελος';

    petrolExpenses = +petrolCostPerMonth.toFixed(1);
    lpgExpenses = +lpgCostPerMonth.toFixed(1);
    cngExpenses = +cngCostPerMonth.toFixed(1);

    petrolCost.textContent = petrolExpenses.toFixed(1) + '€';
    lpgCost.textContent = lpgExpenses.toFixed(1) + '€';
    cngCost.textContent = cngExpenses.toFixed(1) + '€';

    lpgGain = +(petrolCostPerMonth - lpgCostPerMonth).toFixed(2);

    if (activeContainer) {
      configureAmortizationInMonths(lpgGain);
    }

    lpgResult.textContent = lpgGain.toFixed(2) + '€';
    lpgPercentageEl.textContent = lpgPercentageValue.toFixed(1) + '%';

    cngGain = +(petrolCostPerMonth - cngCostPerMonth).toFixed(2);

    cngResult.textContent = cngGain.toFixed(2) + '€';
    cngPercentageEl.textContent = cngPercentageValue.toFixed(1) + '%';

    petrolExpenses = +(petrolExpenses * 12).toFixed(1);
    lpgExpenses = +(lpgExpenses * 12).toFixed(1);
    cngExpenses = +(cngExpenses * 12).toFixed(1);
    lpgGain = +(lpgGain * 12).toFixed(1);
    cngGain = +(cngGain * 12).toFixed(1);

    userSelections.calculator.perMonthCheckbox = true;
  }

  configureEasyPayMonthlyGain();

  userSelections.calculator.kmPerYearValue = kmPerYear;
  userSelections.calculator.trueConsumption = ltPer100Km;
  userSelections.calculator.gain =
    userSelections.selectedFuel === 'lpg' ? lpgResult.textContent : cngResult.textContent;
  userSelections.calculator.percentage =
    userSelections.selectedFuel === 'lpg'
      ? lpgPercentageEl.textContent
      : cngPercentageEl.textContent;
  updateBasketSection({ calculator: true, easyPayMonthlyGain: true, prokatavoliDoseis: true });

  if (allowedToTrigger && step2Triggered && !step3Triggered) {
    trigger_calculator_step_3({ triggered_via: 'click' });
  }

  // calcResultHypothesis({ years: 5 });
  // showHintActiveTime = 0;
  // hintJustClosed = false;
}

function configureAmortizationInMonths(lpgMonthlyGain) {
  const { priceWithVAT } = getSelectedSystemNamePrice();

  if (priceWithVAT === null) return;

  let amortizationInMonths = Math.round(priceWithVAT / lpgMonthlyGain);

  if (lpgMonthlyGain > priceWithVAT) {
    amortizationInMonths = 0;
  }

  document.querySelector('.amortization-months').textContent = amortizationInMonths;
  if (amortizationInMonths === 1) {
    document.querySelector('.amortization-wrapper .amortization-text').textContent = 'μήνα';
  } else {
    document.querySelector('.amortization-wrapper .amortization-text').textContent = 'μήνες';
  }
}

function getSelectedSystemNamePrice() {
  const systems = getSystemsNamePrice(getActiveContainer());
  if (systems[0].name === 'not convertible form') {
    return { priceWithVAT: null };
  }
  let foundSelectedSystem;
  for (let system of systems) {
    system.priceWithVAT = +system.priceNoVAT.split('€')[0] * VAT;
    if (system.priceWithVAT === selectedEasyPaySystemPrice) {
      foundSelectedSystem = system;
    }
  }
  return foundSelectedSystem;
}

function calcCoverWidth(slider) {
  const sliderMaxMin = (slider.max - slider.value) / (slider.max - slider.min);
  let offset;

  offset = sliderMaxMin > 0.2 ? 0 : 1.5;

  return sliderMaxMin * 100 + offset;
}

function isFirefox() {
  return navigator.userAgent.indexOf('Firefox') !== -1;
}

/* Calculator END */

/* STORAGE */
function saveUserSelections() {
  if (typeof Storage !== 'undefined')
    preferredStorage.setItem('userSelections', JSON.stringify(userSelections));
}
function getUserSelections() {
  if (typeof Storage !== 'undefined') return JSON.parse(preferredStorage.getItem('userSelections'));
  return null;
}
function saveUserInfo() {
  if (typeof Storage !== 'undefined')
    preferredStorage.setItem('userInfo', JSON.stringify(userInfo));
}
function getUserInfo() {
  if (typeof Storage !== 'undefined') return JSON.parse(preferredStorage.getItem('userInfo'));
  return null;
}

function isFacebookBrowser() {
  let ua = navigator.userAgent || navigator.vendor || window.opera;
  return ua.indexOf('FBAN') > -1 || ua.indexOf('FBAV') > -1;
}

/* SUMMARY DOWNLOAD */
document.querySelector('.open-download-form').addEventListener('click', e => {
  formType = 'DOWNLOAD';
  showFacebookBrowserProblem(true);
  document.querySelector('#submitSummaryBtn').value = 'Κατέβασε και εκτύπωσε!';

  const hasStrictSummaryPolicy = getStrictSummaryPolicy();
  document.querySelector('.name-mandatory').textContent = hasStrictSummaryPolicy
    ? '*'
    : '(προαιρετικό)';
  document.querySelector('.phone-mandatory').textContent = hasStrictSummaryPolicy
    ? '*'
    : '(προαιρετικό)';
  document.querySelector('.email-mandatory').textContent = '(προαιρετικό)';

  document.querySelector('#summaryFormTitle').textContent = hasStrictSummaryPolicy
    ? 'Πρόσθεσε τα στοιχεία σου για την καλύτερη εξυπηρέτησή σου!'
    : 'Πρόσθεσε, προαιρετικά, τα στοιχεία σου για την καλύτερη εξυπηρέτησή σου!';
  trigger_opened_summary_form({
    summary_type: 'download',
    is_facebook_browser: isFacebookBrowser()
  });
});
document.querySelector('.open-email-form').addEventListener('click', e => {
  formType = 'EMAIL';
  showFacebookBrowserProblem(false);
  document.querySelector('#submitSummaryBtn').value = 'Πάρε με Email!';

  const hasStrictSummaryPolicy = getStrictSummaryPolicy();
  document.querySelector('.name-mandatory').textContent = hasStrictSummaryPolicy
    ? '*'
    : '(προαιρετικό)';
  document.querySelector('.phone-mandatory').textContent = hasStrictSummaryPolicy
    ? '*'
    : '(προαιρετικό)';
  document.querySelector('.email-mandatory').textContent = '*';

  document.querySelector('#summaryFormTitle').textContent = hasStrictSummaryPolicy
    ? 'Πρόσθεσε τα στοιχεία σου για την καλύτερη εξυπηρέτησή σου!'
    : 'Πρόσθεσε, προαιρετικά, τα στοιχεία σου για την καλύτερη εξυπηρέτησή σου!';

  trigger_opened_summary_form({
    summary_type: 'email',
    is_facebook_browser: isFacebookBrowser()
  });
});

document
  .querySelector('#submitSummaryBtn')
  .addEventListener('click', e => handleSummarySubmit(e, 'form'));

document.querySelector('#downloadSummaryBtnBasket').addEventListener('click', e => {
  document.querySelector('.side-bar-close').click();
  document.querySelector('#summary').scrollIntoView({ behavior: 'smooth' });
  document.querySelector('.open-download-form').click();
  // downloadSummarySubmit(e, 'basket', 'DOWNLOAD');
});
document.querySelector('#emailSummaryBtnBasket').addEventListener('click', e => {
  document.querySelector('.side-bar-close').click();
  document.querySelector('#summary').scrollIntoView({ behavior: 'smooth' });
  document.querySelector('.open-email-form').click();
  // emailSummarySubmit(e, 'basket', 'EMAIL');
});

function handleSummarySubmit(e, triggeredFrom) {
  e.preventDefault();
  formType === 'DOWNLOAD'
    ? downloadSummarySubmit(e, triggeredFrom, formType)
    : emailSummarySubmit(e, triggeredFrom, formType);
}

function hasUserInfo() {
  const ret = getUserInfo();

  if (!ret || !ret.username || !ret.email || !ret.phone) return false;
  else return true;
}

function hasResult() {
  if (
    !getActiveContainer() ||
    !userSelections ||
    !Object.keys(userSelections.vehicle).length ||
    (userSelections.vehicle.suggestions && !userSelections.vehicle.suggestions.hasResult)
  ) {
    return false;
  } else return true;
}

function downloadSummarySubmit(e, triggeredFrom, formType) {
  const validationResult = validateUserForm(triggeredFrom, formType);
  if (!validationResult.valid) return handleInvalidDownload(validationResult.msg);

  [...document.querySelectorAll('.summary-form-error')].map(el => (el.style.display = 'none'));

  const dataToSend = prepareDataToSend();

  // console.log(validationResult, 'ok');

  startLoadingSelect(e.target, triggeredFrom, 'download');
  const submitSummaryBtn = document.querySelector('#submitSummaryBtn');
  submitSummaryBtn.setAttribute('disabled', 'true');
  submitSummaryBtn.style.cursor = 'wait';

  fetch(downloadSummaryUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ data: dataToSend })
  })
    .then(res => {
      if (res.status !== 200) {
        endLoadingSelect(e.target, triggeredFrom, 'download');
        submitSummaryBtn.removeAttribute('disabled');
        submitSummaryBtn.style.cursor = 'pointer';
        if (res.status === 429) {
          handleInvalidDownload(
            'Έχετε ξεπεράσει το όριο των κλήσεων για την προσφορά, προσπαθήστε αργότερα'
          );
        }
        return null;
      }
      return res.blob();
    })
    .then(blob => {
      if (!blob) return;
      const newBlob = new Blob([blob], { type: 'application/pdf' });
      downloadFile(newBlob, 'Η προσφορά μου -' + dataToSend.userInfo.username);
      endLoadingSelect(e.target, triggeredFrom, 'download');
      submitSummaryBtn.removeAttribute('disabled');
      submitSummaryBtn.style.cursor = 'pointer';
      closeSummaryForm();
      trigger_system_summary('download');
    })
    .catch(error => {
      endLoadingSelect(e.target, triggeredFrom, 'download');
      submitSummaryBtn.removeAttribute('disabled');
      submitSummaryBtn.style.cursor = 'pointer';
      console.error('Error Fetch:', error);
    });
}

function prepareDataToSend() {
  const dataToSend = userSelections;
  dataToSend.mapBaseUrl = mapBaseUrl;
  dataToSend.userInfo = userInfo;
  dataToSend.userInfo.category = getEasyPayFileUploadCategory();
  dataToSend.sourceReferrerDomain = sourceReferrerDomain;
  dataToSend.isPremiumOffer = isPremiumOffer();
  delete dataToSend.fuelPrices;
  delete dataToSend.vehicle.identification.fetchedData;
  return dataToSend;
}

function isPremiumOffer() {
  if (!hasResult()) return false;

  if (userSelections?.easyPay?.system) {
    if (
      !userSelections?.easyPay?.system?.name.includes('E-GO') &&
      !userSelections?.easyPay?.system?.name.includes('Μονού Ψεκασμού')
    ) {
      return true;
    }
  } else {
    const activeContainer = getActiveContainer();
    const notPremiumIds = [
      'notConvertible-form',
      'notConvertible-lpg',
      'notConvertible-cng',
      'suggested-lpg-ego',
      'suggested-lpg-monou'
    ];
    if (activeContainer && !notPremiumIds.includes(activeContainer.id)) {
      return true;
    }
  }
  return false;
  // if (remainingPremium) {
  //   if (
  //     new Date().getFullYear() === 2024 &&
  //     userSelections.easyPay.system.name.indexOf('C-OBD') !== -1 &&
  //     userSelections.selectedFuel === 'lpg'
  //   ) {
  //     return true;
  //   }
  // }
}

function emailSummarySubmit(e, triggeredFrom, formType) {
  const validationResult = validateUserForm(triggeredFrom, formType);
  if (!validationResult.valid) return handleInvalidDownload(validationResult.msg);

  [...document.querySelectorAll('.summary-form-error')].map(el => (el.style.display = 'none'));

  const dataToSend = prepareDataToSend();

  // console.log(validationResult, 'ok');

  startLoadingSelect(e.target, triggeredFrom, 'email');
  const submitSummaryBtn = document.querySelector('#submitSummaryBtn');
  submitSummaryBtn.setAttribute('disabled', 'true');
  submitSummaryBtn.style.cursor = 'wait';

  fetch(emailSummaryUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ data: dataToSend })
  })
    .then(res => {
      if (res.status !== 200) {
        endLoadingSelect(e.target, triggeredFrom, 'email');
        submitSummaryBtn.removeAttribute('disabled');
        submitSummaryBtn.style.cursor = 'pointer';

        if (res.status === 429) {
          handleInvalidDownload(
            'Έχετε ξεπεράσει το όριο των κλήσεων για την προσφορά, προσπαθήστε αργότερα'
          );
        } else {
          handleInvalidDownload('Το email που καταχωρήσατε δεν είναι έγκυρο, ξαναπροσπαθήστε');
        }
        return;
      }
      return res.json();
    })
    .then(data => {
      if (!data) return;
      endLoadingSelect(e.target, triggeredFrom, 'email');
      submitSummaryBtn.removeAttribute('disabled');
      submitSummaryBtn.style.cursor = 'pointer';

      if (triggeredFrom === 'form') {
        document.querySelector('.summary-success-form').style.display = 'block';
        document.querySelector('.success-msg-email').textContent = userInfo.email;
        setTimeout(() => {
          closeSummaryForm();
          document.querySelector('.summary-success-form').style.display = 'none';
        }, 3000);
      } else if (triggeredFrom === 'basket') {
        document.querySelector('.summary-form-success').style.display = 'block';
        document.querySelector('.success-msg-email-basket').textContent = userInfo.email;
        setTimeout(() => {
          document.querySelector('.summary-form-success').style.display = 'none';
        }, 3000);
      }
      trigger_system_summary('email');
    })
    .catch(error => {
      endLoadingSelect(e.target, triggeredFrom, 'email');
      submitSummaryBtn.removeAttribute('disabled');
      submitSummaryBtn.style.cursor = 'pointer';
      console.error('Error Fetch:', error);
    });
}

function closeSummaryForm() {
  document.querySelector('.email-contact-pop-up').style.display = 'none';
  const overlay = document.querySelector('.email-overlay');
  overlay && (overlay.style.display = 'none');
}

function getStrictSummaryPolicy() {
  return strictSummaryPolicyReferrers.includes(sourceReferrerDomain);
}

function validateUserForm(triggeredFrom = null, formType) {
  if (triggeredFrom === 'basket' && isFacebookBrowser()) {
    return {
      valid: false,
      msg: 'Για να κατεβάσετε την προσφορά θα πρέπει να ανοίξετε την ιστοσελίδα σε Chrome, Mozilla ή Safari, διότι ο ενσωματομένως περιηγητής του Facebook δεν επιτρέπει τη λήψη αρχείων.'
    };
  }
  if (!hasResult())
    return {
      valid: false,
      msg: 'Θα πρέπει πρώτα να επιλέξετε το όχημα σας από το Βήμα 1!'
    };

  const hasStrictSummaryPolicy = getStrictSummaryPolicy();

  if (hasStrictSummaryPolicy) {
    if (!document.querySelector('.user-info-username').value)
      return { valid: false, msg: 'Απαιτείται ονοματεπώνυμο' };
  }

  const userEmail = document.querySelector('.user-info-email').value;
  if (userEmail && !isEmail(userEmail)) return { valid: false, msg: 'Απαιτείται έγκυρο email' };

  if (formType === 'EMAIL' && !isEmail(userEmail))
    return { valid: false, msg: 'Απαιτείται έγκυρο email' };

  const userPhone = document.querySelector('.user-info-phone').value;
  if (userPhone && (isNaN(userPhone) || userPhone.length !== 10))
    return { valid: false, msg: 'Απαιτείται έγκυρος αριθμός τηλεφώνου (10ψηφία)' };

  if (hasStrictSummaryPolicy) {
    if (!userPhone) return { valid: false, msg: 'Απαιτείται τηλέφωνο' };
  }
  return { valid: true };
}

function isEmail(email) {
  const re =
    /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;
  return re.test(String(email).toLowerCase());
}

function handleInvalidDownload(msg) {
  const formErrorEls = [...document.querySelectorAll('.summary-form-error')];
  formErrorEls.map(el => (el.style.display = 'block'));
  formErrorEls.map(el => (el.textContent = msg));

  setTimeout(() => formErrorEls.forEach(el => (el.style.display = 'none')), 4000);
}

function downloadFile(blob, fileName) {
  if (window.navigator && window.navigator.msSaveOrOpenBlob) {
    window.navigator.msSaveOrOpenBlob(newBlob);
    return;
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = fileName + '.pdf';
  document.body.append(link);
  link.click();
  link.remove();

  // in case the Blob uses a lot of memory
  setTimeout(() => URL.revokeObjectURL(link.href), 7000);
}

/* STORES */

function initStores() {
  if (userSelections.location) {
    locationOnChange(userSelections.location.place, true);
  } else {
    locationOnChange(storesLocationSelect.value, true);
  }
  // enableGPSButtonClick();
}

document.querySelector('#stores').addEventListener('click', () => {
  if (geolocationError) {
    document.querySelector('.geolocation-error').style.display = 'none';
    geolocationError = false;
  }
});

document.querySelector('.open-map-btn').addEventListener('click', () => {
  const url = `${mapBaseUrl}?gps=ΝΟΜΟΣ%20${
    storesLocationSelect.options[storesLocationSelect.selectedIndex].innerHTML
  }&filters=1`;
  window.open(url, '_blank');
});

[...document.querySelectorAll('.enable-gps-btn')].forEach(btn =>
  btn.addEventListener('click', enableGPSButtonClick)
);

async function enableGPSButtonClick({ showError = true } = {}) {
  try {
    const currentLatLng = await getCurrentPosition();
    // console.log('my current position', currentLatLng);
    populateClosestsPins({ lat: currentLatLng[0], lng: currentLatLng[1] });
  } catch (e) {
    console.log('error on geolocation', e);
    if (!showError) return;
    geolocationError = true;
    const error = document.querySelector('.geolocation-error');
    error.textContent = isFacebookBrowser()
      ? 'Ανοίξτε τη σελίδα σε άλλον περιηγητή (Chrome, Firefox κλπ) γιατί το GPS δεν υποστηρίζεται από το περιηγητή του Facebook. Επιλέξτε τις τρεις κουκίδες πάνω δεξιά στις ρυθμίσεις και στη συνέχεια άνοιγμα στο Chrome (ή άλλον περιηγητή).'
      : 'Η τοποθεσία σας είναι απενεργοποιημένη, προσπαθήστε ξανά';
    error.style.display = 'block';
  }
}

function setLocationSelectHeader(label) {
  if (isLocationSelected) return;
  const temp = [...locationSelect.options].map(option => option.outerHTML);
  temp[0] = `<option value="">${label}</option>`;
  locationSelect.innerHTML = temp.join('');
}

storesLocationSelect.addEventListener('change', e => locationOnChange(e.target.value));
function locationOnChange(value, init = false) {
  if (!value) {
    isLocationSelected = false;
    return;
  }
  isLocationSelected = true;

  fuelPricesSelect.value = value;
  if (!init) {
    modifyFuelPriceSliders(value, { save: true });
    [...document.querySelectorAll('.place-calc-descr')].map(
      el => (el.textContent = fuelPricesSelect.options[fuelPricesSelect.selectedIndex].textContent)
    );
  }

  notConvertibleFormLocationSelect.value = value;

  storesLocationSelect.value = value;
  document.querySelector('.searching-place-text-location').textContent =
    storesLocationSelect.options[storesLocationSelect.selectedIndex].innerHTML;
  resetLocationContainer();

  if (
    userSelections.location &&
    userSelections.location.numPlaces &&
    (userSelections.location.numPlaces.places || userSelections.location.numPlaces.places === 0) &&
    userSelections.location.place === value &&
    userSelections.location.place === userSelections.location.numPlaces.place
  ) {
    fetchedPinsLength = userSelections.location.numPlaces.places;
    populateLocationContainerResults(fetchedPinsLength);
    return;
  }

  fetch(numPlaceUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ place: value, lovatoServices: ['lovatoSystems'] })
  })
    .then(response => {
      status = response.status;
      return response.json();
    })
    .then(data => {
      if (status != 200) {
        //DEBUG
        // start loading in pins result
        // endLoadingSelect(dimensionSelect);
        // litresSelect.innerHTML = `<option value="">Προσπαθήστε ξανά ${data.msg}</option>`;
        console.error(status);
        return;
      }
      fetchedPinsLength = data;
      populateLocationContainerResults(fetchedPinsLength);
      if (userSelections.location && userSelections.location.numPlaces) {
        userSelections.location.numPlaces = {
          place: storesLocationSelect.value,
          places: fetchedPinsLength
          // expDate:
          //   !userSelections.location.numPlaces || isExpired(userSelections.location.numPlaces.expDate)
          //     ? setExpDate(numPlacesCacheTime)
          //     : userSelections.location.numPlaces.expDate
        };
        userSelections.location.place = storesLocationSelect.value;
      } else {
        userSelections.location = {
          numPlaces: {
            place: storesLocationSelect.value,
            places: fetchedPinsLength
          },
          place: storesLocationSelect.value
        };
      }
      saveUserSelections();
    })
    .catch(error => {
      //endLoadingSelect(dimensionSelect);
      //litresSelect.innerHTML = '<option value="">Προσπαθήστε ξανά</option>';
      console.error('Pins Error Fetch:', error);
    });

  // showResults();
}

function resetLocationContainer() {
  document.querySelector('.searching-location').style.display = 'flex';
  // document.querySelector('.location-results-container').style.display = 'none';
}

function populateLocationContainerResults(fetchedPinsLength) {
  if (fetchedPinsLength) {
    document.querySelector('.pins-found').style.display = 'block';
    document.querySelector('.pins-not-found').style.display = 'none';
    document.querySelector('.found-places-text-location').textContent = fetchedPinsLength;
  } else {
    document.querySelector('.pins-found').style.display = 'none';
    document.querySelector('.pins-not-found').style.display = 'block';
  }

  const locationStr = storesLocationSelect.options[storesLocationSelect.selectedIndex].innerHTML;
  document.querySelector('.selected-location-string').textContent =
    locationStr.charAt(0).toUpperCase() + locationStr.slice(1).toLowerCase();

  document.querySelector('.searching-location').style.display = 'none';
  // document.querySelector('#locationResultsContainer').style.display = 'flex';
}

function getCurrentPosition() {
  return new Promise((resolve, reject) => {
    let geolocationOptions = {
      enableHighAccuracy: true,
      timeout: 5000,
      maximumAge: 0
    };

    navigator.geolocation.getCurrentPosition(
      pos => {
        resolve([pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy]);
      },
      err => {
        console.warn(`Error on geolocation: ${err.code}: ${err.message}`);
        reject(err.message);
      },
      geolocationOptions
    );
  });
}

function populateClosestsPins(userLatLng) {
  document.querySelector('.searching-closests').style.display = 'flex';

  fetch(closestUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      geometry: userLatLng,
      lovatoServices: ['lovatoSystems'],
      kmLimit: 150,
      pinsLimit: 20
    })
  })
    .then(response => {
      status = response.status;
      return response.json();
    })
    .then(data => {
      if (status != 200) {
        console.error(status);
        return;
      }
      fetchedClosests = data.closestPins;
      openLocationListContainer();
      addLocationStr(data.location);
      prepareClosestList(fetchedClosests);
      document.querySelector('.searching-closests').style.display = 'none';
    })
    .catch(error => {
      //endLoadingSelect(dimensionSelect);
      //litresSelect.innerHTML = '<option value="">Προσπαθήστε ξανά</option>';
      console.error('Pins Error Fetch:', error);
    });
}

function openLocationListContainer() {
  const locationListContainer = document.querySelector('.location-list-container');
  locationListContainer.style.display = 'flex';
  locationListContainer.style.height = 'auto';
}

function addLocationStr(location) {
  document.querySelector('.location-address-string').textContent = location;
}

function prepareClosestList(fetchedClosests) {
  generateListItems(fetchedClosests);
  populateClosestsList(fetchedClosests);
}

function generateListItems(fetchedClosests) {
  const listItem = document.querySelector('.list-item').cloneNode(true);
  const containerList = document.querySelector('.location-list-block');
  [...containerList.querySelectorAll('.list-item')].forEach(el => {
    el.remove();
  });
  for (let i = 0; i < fetchedClosests.length; i++) {
    const cloneListItem = listItem.cloneNode(true);
    containerList.appendChild(cloneListItem);
  }
}

function populateClosestsList(fetchedClosests) {
  let names, addresses, phones, emails, distances, openMaps;

  let geometryParam;
  const filtersParam = '1';

  names = [...document.querySelectorAll('.closest-name')];
  addresses = [...document.querySelectorAll('.closest-address')];
  phones = [...document.querySelectorAll('.closest-phone')];
  emails = [...document.querySelectorAll('.closest-email')];
  distances = [...document.querySelectorAll('.closest-distance')];
  openMaps = [...document.querySelectorAll('.closest-open-map')];

  fetchedClosests.forEach((closest, i) => {
    names[i].textContent = closest.pin.properties.name;
    addresses[i].textContent = closest.pin.properties.address;
    phones[i].textContent = closest.pin.properties.phone;
    emails[i].textContent = closest.pin.properties.email ? closest.pin.properties.email : '';
    distances[i].textContent = Math.round(closest.distance * 100) / 100;

    // gpsParam = encodeURI(closest.pin.properties.address);
    // openMaps[i].href = `${mapBaseUrl}?gps=${gpsParam}&filters=${filtersParam}`;
    // nameParam = encodeURI(closest.pin.properties.name);
    // openMaps[i].href = `${mapBaseUrl}?name=${nameParam}&filters=${filtersParam}`;
    let { lat, lng } = closest.pin.geometry;
    geometryParam = lat + ',' + lng;
    openMaps[i].href = `${mapBaseUrl}?geometry=${geometryParam}&filters=${filtersParam}`;
    openMaps[i].target = '_blank';
  });
}

/* CSS */

function initCss() {
  //LPG
  document.querySelectorAll('.suggested-overlay-block').forEach(el => {
    mouseLeaveSuggestedOverlayLPG(el);
    el.addEventListener('mouseleave', e => mouseLeaveSuggestedOverlayLPG(el));
  });
  document.querySelectorAll('.suggested-system-value-block').forEach(el => {
    el.addEventListener('mouseenter', e => mouseEnterSuggestedOverlayLPG(el));
  });

  //CNG
  document.querySelectorAll('.suggested-overlay-block-cng').forEach(el => {
    mouseLeaveSuggestedOverlayCNG(el);
    el.addEventListener('mouseleave', e => mouseLeaveSuggestedOverlayCNG(el));
  });
  document.querySelectorAll('.suggested-system-value-block').forEach(el => {
    el.addEventListener('mouseenter', e => mouseEnterSuggestedOverlayCNG(el));
  });
}

function mouseEnterSuggestedOverlayLPG(el) {
  const parent = el.closest('.suggested-lpg-system');
  if (!parent) return;
  const target = parent.querySelector('.suggested-overlay-block');
  target.classList.remove('fade-out');
  target.classList.add('fade-in');
}
function mouseLeaveSuggestedOverlayLPG(el) {
  const parent = el.closest('.suggested-lpg-system');
  const target = parent.querySelector('.suggested-overlay-block');
  target.classList.remove('fade-in');
  target.classList.add('fade-out');
}
function mouseEnterSuggestedOverlayCNG(el) {
  const parent = el.closest('.suggested-cng-system');
  if (!parent) return;
  const target = parent.querySelector('.suggested-overlay-block-cng');
  target.classList.remove('fade-out');
  target.classList.add('fade-in');
}
function mouseLeaveSuggestedOverlayCNG(el) {
  const parent = el.closest('.suggested-cng-system');
  const target = parent.querySelector('.suggested-overlay-block-cng');
  target.classList.remove('fade-in');
  target.classList.add('fade-out');
}

/* CONTACT FORM */
document.querySelector('#contactForm').addEventListener('submit', e => {
  e.preventDefault();
  const validationResult = validateContactForm();
  if (!validationResult.valid) return handleInvalidContactForm(validationResult.msg);

  sendContactEmail();
});

function validateContactForm() {
  if (!userInfo.username) return { valid: false, msg: 'Απαιτείται ονοματεπώνυμο' };
  if (!isEmail(userInfo.email)) return { valid: false, msg: 'Απαιτείται έγκυρο email' };
  if (isNaN(userInfo.phone) || userInfo.phone.length != 10)
    return { valid: false, msg: 'Απαιτείται έγκυρος αριθμός τηλεφώνου (10ψηφία)' };
  if (!document.querySelector('#contactMsg').value)
    return { valid: false, msg: 'Παρακαλούμε γράψτε πρώτα το μήνυμα σας' };
  // if (!hasUserInfo()) return { valid: false, msg: 'Συμπληρώστε πρώτα τα προσωπικά σας στοιχεία' };
  return { valid: true };
}

function handleInvalidContactForm(msg) {
  const formErrorEl = document.querySelector('.contact-form-error');
  formErrorEl.style.display = 'block';
  formErrorEl.textContent = msg;
  setTimeout(() => (formErrorEl.style.display = 'none'), 4000);
}

function sendContactEmail() {
  const data = {
    user: userInfo,
    msg: document.querySelector('#contactMsg').value,
    form: {
      url: location.origin + location.pathname,
      name: document.querySelector('#contactForm').dataset.name,
      date: `${new Date().toLocaleDateString('el')}, ${new Date().toLocaleTimeString('el')}`
    },
    userSelections: hasResult() && userSelections
  };

  document.querySelector('#contactSubmit').value = 'Γίνεται η αποστολή...';
  fetch(urlContactForm, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ data })
  })
    .then(res => res.json())
    .then(data => {
      document.querySelector('.contact-form-success').style.display = 'block';
      document.querySelector('#contactSubmit').value = 'Αποστολή';
      document.querySelector('#contactMsg').value = '';
      setTimeout(() => {
        document.querySelector('.contact-form-success').style.display = 'none';
      }, 6000);
    })
    .catch(e => {
      console.error('Error on contact form email:', e);
      handleInvalidContactForm('Υπήρξε πρόβλημα κατά την αποστολή, προσπαθήστε αργότερα');
      document.querySelector('#contactSubmit').value = 'Αποστολή';
    });
}

/* gps # only on mobile */
document
  .querySelector('.gps-btn-after-img')
  .addEventListener(
    'click',
    () => isMobile() && document.querySelector('#storesGPS').scrollIntoView({ behavior: 'smooth' })
  );

function isMobile() {
  return window.matchMedia('screen and (max-width: 768px)').matches;
}
function isMobile479() {
  return window.matchMedia('screen and (max-width: 479px)').matches;
}

/* LOTTERY */
// const seedDate = new Date(2021, 7, 28, 1, 8);
// const seedDate = new Date('9/10/21');
// let baseDate;

// const _second = 1000;
// const _minute = _second * 60;
// const _hour = _minute * 60;
// const _day = _hour * 24;
// const lotteryDaysInterval = 20;

// const daysCountdown = document.querySelector('#days');
// const hoursCountdown = document.querySelector('#hours');
// const minutesCountdown = document.querySelector('#minutes');
// const secondsCountdown = document.querySelector('#seconds');

// function initLotteryCountdown() {
//   fetch(baseDateUrl)
//     .then(response => {
//       status = response.status;
//       return response.json();
//     })
//     .then(data => {
//       if (status != 200) {
//         console.error('Error Status Base Date Fetch:', status);
//         baseDate = new Date('1/1/2001');

//         return;
//       }
//       // console.log('Base Date:', data);
//       baseDate = new Date(data);
//       // baseDate = new Date(new Date().getTime() + 60000);
//       showBaseDate();
//       startCountdown();
//     })
//     .catch(error => {
//       baseDate = new Date('2/1/2001');
//       showBaseDate();
//       console.error('Error Base Date Fetch:', error);
//     });
// }

// function calculateTime(remainingMilliseconds) {
//   const seconds = Math.floor((remainingMilliseconds % _minute) / _second);
//   const minutes = Math.floor((remainingMilliseconds % _hour) / _minute);
//   const hours = Math.floor((remainingMilliseconds % _day) / _hour);
//   const days = Math.floor(remainingMilliseconds / _day);
//   populateCountdown(days, hours, minutes, seconds);
// }

// function populateCountdown(days, hours, minutes, seconds) {
//   daysCountdown.textContent = days.toString().length === 1 ? '0' + days : days;
//   hoursCountdown.textContent = hours.toString().length === 1 ? '0' + hours : hours;
//   minutesCountdown.textContent = minutes.toString().length === 1 ? '0' + minutes : minutes;
//   secondsCountdown.textContent = seconds.toString().length === 1 ? '0' + seconds : seconds;
// }

// function showBaseDate() {
//   const day =
//     baseDate.getDate().toString().length === 1 ? '0' + baseDate.getDate() : baseDate.getDate();
//   const month =
//     (baseDate.getMonth() + 1).toString().length === 1
//       ? '0' + (baseDate.getMonth() + 1)
//       : baseDate.getMonth() + 1;
//   const year = baseDate.getFullYear().toString().substring(2, baseDate.getFullYear().length);
//   document.querySelector('.base-date').textContent = `${day}/${month}/${year}`;
// }

// function startCountdown() {
//   let nextLotteryDate = baseDate;
//   let remainingMilliseconds = nextLotteryDate - new Date();
//   calculateTime(remainingMilliseconds);
//   setInterval(() => {
//     nextLotteryDate = baseDate;
//     remainingMilliseconds = nextLotteryDate - new Date();
//     if (remainingMilliseconds < 0) {
//       baseDate = getNextLotteryDate(baseDate);
//       showBaseDate();
//       nextLotteryDate = baseDate;

//       remainingMilliseconds = nextLotteryDate - new Date();
//     }
//     calculateTime(remainingMilliseconds);
//   }, 1000);
// }

// function getNextLotteryDate(date) {
//   const minutes = 60 * 24 * lotteryDaysInterval;
//   return new Date(date.getTime() + minutes * 60000);
// }

/* GTAG */
let gtagDebug = false;
function triggerGtagEvent(eventName, params = {}) {
  if (!gtagDebug && window.location.href.includes('webflow.io'))
    return { status: 'Error', message: 'dev' };
  if (typeof gtag === 'undefined') return { status: 'Error', message: 'gtag undefined' };
  if (typeof eventName === 'undefined' || eventName === '')
    return { status: 'Error', message: 'eventName undefined' };

  params.source_referrer_domain = sourceReferrerDomain;
  gtag('event', eventName, params);
  return {
    status: 'OK',
    message: `"${eventName}" event triggered with params: "${
      Object.keys(params).length && JSON.stringify(params)
    }"`
  };
}

// learn_more_klirwsh
// document
//   .querySelector('.link-block-6')
//   .addEventListener('click', e => trigger_learn_more_klirwsh());
// function trigger_learn_more_klirwsh() {
//   triggerGtagEvent('learn_more_klirwsh', { from_page: 'arxiki' });
// }

// step_2_ok
function trigger_car_step_2() {
  step2Triggered = true;
  step3Triggered = false;
  step4Triggered = false;
  step3ActiveTime = 0;
  step4ActiveTime = 0;

  // hintClosedCounter = 0;

  resetProgressSteps();
  changeProgressStepState('car', 'green');
  // changeProgressStepState('calculator', 'next');

  triggerGtagEvent('car_step_2', {
    selected_fuel: userSelections.selectedFuel,
    vehicle_make: userSelections.vehicle.identification.vehicleValues.make,
    vehicle_year: userSelections.vehicle.identification.vehicleValues.year,
    vehicle_model: userSelections.vehicle.identification.vehicleValues.model,
    vehicle_description: userSelections.vehicle.identification.vehicleValues.description,
    suggested_system: userSelections.vehicle.suggestions.systems[0].name
  });
}

function trigger_not_convertible(notConvForm = false) {
  triggerGtagEvent('not_convertible', {
    selected_fuel: userSelections.selectedFuel,
    vehicle_make: userSelections.vehicle.identification.vehicleValues.make,
    vehicle_year: userSelections.vehicle.identification.vehicleValues.year,
    vehicle_model: userSelections.vehicle.identification.vehicleValues.model,
    vehicle_description: userSelections.vehicle.identification.vehicleValues.description,
    not_conv_form: notConvForm
  });
}

function isElementInViewport(el) {
  const rect = el.getBoundingClientRect();
  const top = rect.top / (window.innerHeight || document.documentElement.clientHeight);
  const bottom = rect.bottom / (window.innerHeight || document.documentElement.clientHeight);

  return (
    ((top <= 0.5 && top >= 0) ||
      (bottom <= 1 && bottom >= 0.5) ||
      (rect.height >= (window.innerHeight || document.documentElement.clientHeight) &&
        top <= 0.5 &&
        bottom >= 0.5)) &&
    rect.left >= 0 &&
    rect.right <= (window.innerWidth || document.documentElement.clientWidth)
  );
}

let systemSummaryTriggered = false;

function trigger_system_summary(type) {
  systemSummaryTriggered = true;
  changeProgressStepState('summary', 'green');
  togglePulse('.summary-pulse', false);
  triggerGtagEvent('system_summary', { summary_type: type });
}

let step2Triggered = false,
  step3ActiveTime = 0,
  step4ActiveTime = 0,
  step3Triggered = false,
  step4Triggered = false,
  stepSecondsNeededToTrigger = 8;

function initStepInterval() {
  setInterval(() => {
    step3CalculatorWatch();
    step4EasyPayWatch();
    // showHintWatch();
  }, 1000);
}

function step3CalculatorWatch() {
  if (!step2Triggered) {
    step3ActiveTime = 0;
    return;
  }
  if (isElementInViewport(document.querySelector('#calculator'))) {
    step3ActiveTime++;
    if (step3ActiveTime >= stepSecondsNeededToTrigger && !step3Triggered) {
      trigger_calculator_step_3({ triggered_via: 'time' });
    }
  }
}

function step4EasyPayWatch() {
  if (!step2Triggered) {
    step4ActiveTime = 0;
    return;
  }
  if (isElementInViewport(document.querySelector('#easy-pay'))) {
    step4ActiveTime++;
    if (step4ActiveTime >= stepSecondsNeededToTrigger && !step4Triggered) {
      trigger_easy_pay_step_4({ triggered_via: 'time' });
    }
  }
}

function trigger_calculator_step_3(options) {
  if (!step2Triggered) return;
  step3Triggered = true;
  changeProgressStepState('calculator', 'green');
  triggerGtagEvent('calculator_step_3', options);
}

function trigger_easy_pay_step_4(options) {
  if (!step2Triggered) return;
  step4Triggered = true;

  changeProgressStepState('easy-pay', 'green');
  triggerGtagEvent('easyPay_step_4', options);
}

function changeProgressStepState(stepName, state) {
  let stateClassName, display;
  if (state === 'green') {
    stateClassName = 'green-round-checkbox';
    display = 'flex';
  } else if (state === 'gray') {
    stateClassName = 'green-round-checkbox';
    display = 'none';
  }

  [...document.querySelectorAll(`.progress-step-${stepName} .green-round-checkbox`)].map(
    el => (el.style.display = 'none')
  );
  [...document.querySelectorAll(`.progress-step-${stepName} .${stateClassName}`)].map(
    el => (el.style.display = display)
  );

  if (state === 'green') {
    [...document.querySelectorAll(`.progress-step-${stepName} .progress-number`)].map(
      el => (el.style.opacity = '0.6')
    );
    [...document.querySelectorAll(`.progress-step-${stepName} .progress-text`)].map(
      el => (el.style.opacity = '0.6')
    );
    [...document.querySelectorAll(`.progress-step-${stepName} .progress-number`)].map(
      el => (el.style.fontWeight = 'normal')
    );
    [...document.querySelectorAll(`.progress-step-${stepName} .progress-text`)].map(
      el => (el.style.fontWeight = 'normal')
    );
  } else {
    [...document.querySelectorAll(`.progress-step-${stepName} .progress-number`)].map(
      el => (el.style.opacity = '1')
    );
    [...document.querySelectorAll(`.progress-step-${stepName} .progress-text`)].map(
      el => (el.style.opacity = '1')
    );
  }

  if (getStepState('easy-pay') === 'green') {
    applyNextState('summary');
  } else if (getStepState('calculator') === 'green') {
    applyNextState('easy-pay');
  } else if (getStepState('car') === 'green') {
    applyNextState('calculator');
  } else {
    applyNextState('car');
  }

  if (stepName === 'summary' && state === 'green') {
    [...document.querySelectorAll(`.progress-step-${stepName} .progress-number`)].map(
      el => (el.style.fontWeight = 'normal')
    );
    [...document.querySelectorAll(`.progress-step-${stepName} .progress-text`)].map(
      el => (el.style.fontWeight = 'normal')
    );
    if (getStepState('calculator') === 'gray' && getStepState('easy-pay') === 'green') {
      applyNextState('calculator');
    }
  }
}

function getStepState(stepName) {
  if (
    document.querySelector(`.progress-step-${stepName} .green-round-checkbox`).style.display ===
    'flex'
  ) {
    return 'green';
  }
  if (
    document.querySelector(`.progress-step-${stepName} .next-checkbox`).style.display === 'flex'
  ) {
    return 'next';
  }
  return 'gray';
}

function applyNextState(stepName) {
  if (getStepState(stepName) === 'green') return;
  [...document.querySelectorAll(`.next-checkbox`)].map(el => (el.style.display = 'none'));
  [...document.querySelectorAll(`.flex-step .progress-number`)].map(
    el => (el.style.fontWeight = 'normal')
  );
  [...document.querySelectorAll(`.flex-step .progress-text`)].map(
    el => (el.style.fontWeight = 'normal')
  );
  [...document.querySelectorAll(`.progress-step-${stepName} .next-checkbox`)].map(
    el => (el.style.display = 'flex')
  );
  [...document.querySelectorAll(`.progress-step-${stepName} .progress-number`)].map(
    el => (el.style.fontWeight = 'bold')
  );
  [...document.querySelectorAll(`.progress-step-${stepName} .progress-text`)].map(
    el => (el.style.fontWeight = 'bold')
  );
}

function resetProgressSteps() {
  changeProgressStepState('fuel', 'green');
  changeProgressStepState('car', 'gray');
  changeProgressStepState('calculator', 'gray');
  changeProgressStepState('easy-pay', 'gray');
  changeProgressStepState('summary', 'gray');
  // changeProgressStepState('car', 'next');
}

/* Hints */
// const hintEl = document.querySelector('.hint');
// let showHintActiveTime = 0,
//   hintJustClosed = false,
//   hintClosedCounter = 0;
// const hintSecondsNeededToTrigger = 7;
// const hintClosedLimit = 2;

// function showHintWatch() {
//   if (!step2Triggered || hintJustClosed || hintClosedCounter >= hintClosedLimit) {
//     showHintActiveTime = 0;
//     return;
//   }
//   if (isElementInViewport(document.querySelector('#calculator'))) {
//     showHintActiveTime++;
//     if (showHintActiveTime >= hintSecondsNeededToTrigger) {
//       showHint({ section: 'calculator' });
//     }
//   } else {
//     hintEl.classList.remove('show-hint');
//   }
// }

// document.querySelector('.hint-close-btn').addEventListener('click', e => {
//   hintClosedCounter++;
//   hintJustClosed = true;
//   hintEl.classList.remove('show-hint');
// });

// function showHint({ section }) {
//   if (section === 'calculator') {
//     hintEl.classList.add('show-hint');
//   }
// }

// function calcResultHypothesis({ years }) {
//   const fuelGain = userSelections.selectedFuel === 'lpg' ? lpgGain : cngGain;
//   const savingsAfterYears = Math.ceil(fuelGain * years).toLocaleString('el');
//   const expensesAfterYears = Math.ceil(petrolExpenses * years).toLocaleString('el');
//   const fuelTypeString = userSelections.selectedFuel === 'lpg' ? 'υγραεριοκίνηση' : 'φυσικό αέριο';
//   paintResultHypothesis(years, fuelTypeString, savingsAfterYears, expensesAfterYears);
// }

// function paintResultHypothesis(years, fuelTypeString, savingsAfterYears, expensesAfterYears) {
//   const hintYears = document.querySelector('.hint-years');
//   const hintFuel = document.querySelector('.hint-fuel');
//   const hintSavings = document.querySelector('.hint-savings');
//   const hintExpenses = document.querySelector('.hint-expenses');

//   hintYears.textContent = '';
//   hintFuel.textContent = '';
//   hintSavings.textContent = '';
//   hintExpenses.textContent = '';

//   typeResponse(String(years), hintYears);
//   typeResponse(fuelTypeString, hintFuel);
//   typeResponse(savingsAfterYears + '€', hintSavings);
//   typeResponse(expensesAfterYears + '€', hintExpenses);
// }

// //TYPING EFFECT (Word by Word)
// function typeResponse(text, element, speed = 40) {
//   const words = text.split(' ');
//   let i = 0;

//   function type() {
//     if (i < words.length) {
//       element.textContent += words[i] + (i < words.length - 1 ? ' ' : '');
//       i++;
//       setTimeout(type, speed);
//     }
//   }
//   type();
// }

document.querySelector('.sidebar-btn').addEventListener('click', e => {
  trigger_sidebar_open({
    step_2_triggered: step2Triggered,
    step_3_triggered: step3Triggered,
    step_4_triggered: step4Triggered,
    system_summary_triggered: systemSummaryTriggered
  });
});

function trigger_sidebar_open(options) {
  triggerGtagEvent('sidebar_open', options);
}

function trigger_opened_summary_form(options) {
  triggerGtagEvent('opened_summary_form', {
    ...options,
    step_2_triggered: step2Triggered,
    step_3_triggered: step3Triggered,
    step_4_triggered: step4Triggered,
    system_summary_triggered: systemSummaryTriggered
  });
}

// function getSourceReferrerDomain() {
//   let sourceURL =
//     window.location != window.parent.location ? document.referrer : document.location.host;

//   let hostname;
//   if (window.location != window.parent.location) {
//     hostname = new URL(sourceURL).hostname;
//     hostname = hostname.replace('www.', '');
//   } else {
//     hostname = sourceURL;
//   }
//   sourceReferrerDomain = hostname;
// }

/* EASY PAY FILE UPLOADER */
const maxFilenameLength = 18;
const EASY_PAY_MAX_FILES = 6;
const EASY_PAY_MAX_FILE_SIZE = 4;
const dropzoneErrorDict = {
  'You can not upload any more files.': `Μέγιστος αριθμός αρχείων: ${EASY_PAY_MAX_FILES}`,
  "You can't upload files of this type.": 'Τα μόνα επιτρεπτά αρχεία είναι pdf και εικόνες',
  'File too large': 'Το αρχείο είναι πολύ μεγάλο. Μέγιστο όριο 4 MB',
  'Unexpected field': 'Μέγιστος αριθμός αρχείων: 6',
  'File type not allowed': 'Τα μόνα επιτρεπτά αρχεία είναι pdf και εικόνες'
};
let myDropzone;
const uploadProgressBar = document.querySelector('.total-progress .progress-bar');
const easyPayFormEl = document.querySelector('#easyPayForm');
const easyPayFormErrorEl = document.querySelector('.easy-pay-form-error');
const easyPayCategoryDict = {
  0: 'Μισθωτός',
  1: 'Ελ. Επαγγελματίας',
  2: 'Συνταξιούχος',
  3: 'Αγρότης'
};

function easyPayFileUploader() {
  document.querySelector('#openEasyPayFormBtn').addEventListener('click', () => {
    if (!hasResult()) {
      easyPayFormEl.style.display = 'none';
      easyPayFormErrorEl.style.display = 'block';
      setTimeout(() => (easyPayFormErrorEl.style.display = 'none'), 2000);
      return;
    }
    syncEasyPayForm();
    easyPayFormErrorEl.style.display = 'none';

    easyPayFormEl.style.display = 'block';
    document.querySelector('.easy-pay-form-overlay').style.display = 'block';
  });

  function syncEasyPayForm() {
    document.querySelector('.easy-pay-form-system-name').textContent =
      userSelections.easyPay.system.name;
    document.querySelector('.easy-pay-form-price-vat').textContent =
      userSelections.easyPay.system.priceWithVAT;
    document.querySelector('.easy-pay-form-prokatavoli').textContent =
      userSelections.easyPay.noCreditSettings.prokatavoli;
    document.querySelector('.easy-pay-form-doseis').textContent =
      userSelections.easyPay.noCreditSettings.doseis;
    document.querySelector('.easy-pay-form-monthly').textContent =
      userSelections.easyPay.noCreditSettings.monthlyCost;
    document.querySelector('.easy-pay-form-final').textContent =
      userSelections.easyPay.noCreditSettings.finalCost;
    document.querySelector('.easy-pay-form-descr').textContent = isFacebookBrowser()
      ? 'Με την αποστολή της αίτησης θα πάρεις με email την ολοκληρωμένη προσφορά!'
      : 'Με την αποστολή της αίτησης θα κατεβάσεις και θα πάρεις με email την ολοκληρωμένη προσφορά!';
  }

  myDropzone = new Dropzone('#fileUploadContainer', {
    url: easyPayFileUploaderUrl,
    paramName: () => 'file',
    autoQueue: false,
    maxFilesize: EASY_PAY_MAX_FILE_SIZE,
    maxFiles: EASY_PAY_MAX_FILES,
    parallelUploads: EASY_PAY_MAX_FILES,
    uploadMultiple: true,
    acceptedFiles: 'image/*,application/pdf',
    previewTemplate: document.getElementById('easyPayUploadPreview').innerHTML,
    thumbnailWidth: 80,
    thumbnailHeight: 80,
    clickable: '.upload-clickable'
  });

  myDropzone.on('addedfile', file => {
    // if (myDropzone.files.length) {
    // document.querySelector('.dz-message').style.display = 'none';
    // document.querySelector('.dz-message').classList.add('.dz-message-with-files');
    // document.querySelector('#fileUploadContainer').classList.add('.upload-container-with-files');
    // }

    if (
      myDropzone.files.length > EASY_PAY_MAX_FILES ||
      file.size / 1048576 > EASY_PAY_MAX_FILE_SIZE ||
      !file.type
    ) {
      myDropzone.removeFile(file);
      return;
    }

    fixFilePreviewTemplate(file);
  });
  // myDropzone.on('removedfile', file => {
  // console.log('A file has been removed', file);
  // if (!myDropzone.files.length) {
  // document.querySelector('.dz-message').style.display = 'flex';
  //   document.querySelector('.dz-message').classList.remove('.dz-message-with-files');
  //   document
  //     .querySelector('#fileUploadContainer')
  //     .classList.remove('.upload-container-with-files');
  // }
  // });

  myDropzone.on('totaluploadprogress', function (progress) {
    uploadProgressBar.value = progress;
    // disableFileUploaderSubmitBtn();
    if (progress === 100) {
      uploadProgressBar.style.opacity = '0';
      document.querySelector('.total-progress .upload-loading').style.display = 'block';
    }
  });

  myDropzone.on('sendingmultiple', function (file, xhr, formData) {
    formData.append('data', JSON.stringify(prepareDataToSend()));
    // Show the total progress bar when upload starts

    document.querySelector('.total-progress').style.opacity = '1';
    uploadProgressBar.style.opacity = '1';

    // Disable the submit button
    disableFileUploaderSubmitBtn();
  });

  myDropzone.on('successmultiple', function (file, res) {
    document.querySelector('.total-progress .upload-loading').style.display = 'none';
    displayEasyPayMsg('success', 'Η αποστολή ολοκληρώθηκε με επιτυχία!', 6000);

    downloadFileFromEasyPay(res.data, 'Η προσφορά μου -' + userInfo.username);
    myDropzone.removeAllFiles();

    enableFileUploaderSubmitBtn();
    const data = prepareDataToSend();
    triggerEasyPayFileUpload({
      client_category: easyPayCategoryDict[data.userInfo.category],
      system_name: data.easyPay.system.name,
      doseis: data.easyPay.noCreditSettings.doseis,
      monthly_cost: data.easyPay.noCreditSettings.monthlyCost,
      prokatavoli: data.easyPay.noCreditSettings.prokatavoli,
      final_cost: data.easyPay.noCreditSettings.finalCost
    });

    setTimeout(() => {
      easyPayFormEl.style.display = 'none';
      document.querySelector('.easy-pay-form-overlay').style.display = 'none';
    }, 6000);
  });
  myDropzone.on('errormultiple', function (file, res) {
    // console.log('error multiple', res);

    document.querySelector('.total-progress .upload-loading').style.display = 'none';
    enableFileUploaderSubmitBtn();

    if (typeof res === 'string') {
      //client error
      displayEasyPayMsg(
        'error',
        dropzoneErrorDict[res] ||
          `Το αρχείο είναι πολύ μεγάλο. Μέγιστο όριο ${EASY_PAY_MAX_FILE_SIZE} MB`
      );

      if (res.includes('upload files of this type')) {
        // console.log('includes!');
        myDropzone.removeFile(file);
      }

      return;
    }

    //server error
    console.log(res.status, res.name);
    if (res.status === 'error' || res.hasOwnProperty('name')) {
      myDropzone.removeAllFiles();
      displayEasyPayMsg(
        'error',
        dropzoneErrorDict[res.msg || res.message] || res.msg || res.message
      );
      return;
    }
  });

  myDropzone.on('queuecomplete', function (progress) {
    document.querySelector('.total-progress').style.opacity = '0';
  });

  document.querySelector('#easyPayFileUploaderSubmit').addEventListener('click', () => {
    const validationResult = validateFileUploadForm();
    if (!validationResult.valid) return displayEasyPayMsg('error', validationResult.msg);

    myDropzone.enqueueFiles(myDropzone.getFilesWithStatus(Dropzone.ADDED));
  });
  document.querySelector('.file-upload-reset-btn').addEventListener('click', () => {
    myDropzone.removeAllFiles();
  });
}

function fixFilePreviewTemplate(file) {
  if (file.type === 'application/pdf') {
    const previewImgEl = file.previewElement.querySelector('.dz-image-img');
    previewImgEl.src =
      'https://uploads-ssl.webflow.com/60362f40a83dcf0034eb880b/631c6e9292aded48a225dba8_500px-Adobe_PDF_Icon.svg_.png';
    previewImgEl.alt = 'Αρχείο PDF';
    previewImgEl.width = 80;
    previewImgEl.height = 80;
  }

  filename = file.previewElement.querySelector('.dz-filename span').textContent;
  file.previewElement.querySelector('.dz-filename span').textContent =
    filename.length > maxFilenameLength
      ? `${filename.substring(0, maxFilenameLength)}...`
      : filename;

  filesizeEl = file.previewElement.querySelector('.dz-size');
  filesize = filesizeEl.textContent;
}

function downloadFileFromEasyPay(base64, fileName) {
  const link = document.createElement('a');
  link.href = 'data:image/png;base64,' + base64;
  link.download = fileName + '.png';
  document.body.append(link);
  link.click();
  link.remove();
}

function displayEasyPayMsg(type, msg, time = 2000) {
  document
    .querySelector('#fileUploadContainer')
    .classList.add(type === 'error' ? 'container-error' : 'container-success');
  msgEl = document.querySelector('#easyPayForm .utils-msg');
  msgEl.className = 'utils-msg'; //reseting
  msgEl.classList.add(`${type}-msg`);
  msgEl.textContent = msg;
  msgEl.style.opacity = '1';
  setTimeout(() => {
    msgEl.style.opacity = '0';
    document
      .querySelector('#fileUploadContainer')
      .classList.remove(type === 'error' ? 'container-error' : 'container-success');
  }, time);
}

function getEasyPayFileUploadCategory() {
  try {
    const currentTab = [...document.querySelectorAll('#fileUploadTabs a')].filter(el =>
      el.className.includes('w--current')
    )[0];
    return +currentTab.getAttribute('data-w-tab').split(' ')[1] - 1;
  } catch (e) {
    return 0;
  }
}

function validateFileUploadForm() {
  // if (triggeredFrom === 'basket' && isFacebookBrowser()) {
  //   return {
  //     valid: false,
  //     msg: 'Για να κατεβάσετε την προσφορά θα πρέπει να ανοίξετε την ιστοσελίδα σε Chrome, Mozilla ή Safari, διότι ο ενσωματομένως περιηγητής του Facebook δεν επιτρέπει τη λήψη αρχείων.'
  //   };
  // }
  submitBtn = document.querySelector('#easyPayFileUploaderSubmit');
  if (submitBtn.getAttribute('disabled') === 'true') {
    return {
      valid: false,
      msg: 'Παρακαλώ περιμένετε'
    };
  }

  if (!hasResult())
    return {
      valid: false,
      msg: 'Θα πρέπει πρώτα να επιλέξετε το όχημα σας από το Βήμα 1!'
    };
  if (!document.querySelector('.user-info-username').value)
    return { valid: false, msg: 'Απαιτείται ονοματεπώνυμο' };

  const userEmail = document.querySelector('.user-info-email').value;
  if (userEmail && !isEmail(userEmail)) return { valid: false, msg: 'Απαιτείται έγκυρο email' };

  if (!isEmail(userEmail)) return { valid: false, msg: 'Απαιτείται έγκυρο email' };

  const userPhone = document.querySelector('.user-info-phone').value;
  if (userPhone && (isNaN(userPhone) || userPhone.length !== 10))
    return { valid: false, msg: 'Απαιτείται έγκυρος αριθμός τηλεφώνου (10ψηφία)' };
  if (!userPhone) return { valid: false, msg: 'Απαιτείται έγκυρος αριθμός τηλεφώνου (10ψηφία)' };
  // if (!hasUserInfo()) return { valid: false, msg: 'Συμπληρώστε πρώτα τα προσωπικά σας στοιχεία' };

  if (!myDropzone.files.length) {
    return { valid: false, msg: 'Παρακαλώ προσθέστε τα απαιτούμενα δικαιολογητικά' };
  }

  return { valid: true };
}

sumbitFileUploaderBtn = document.querySelector('#easyPayFileUploaderSubmit');
disableDropzoneEl = document.querySelector('#disableDropzoneDiv');
function disableFileUploaderSubmitBtn() {
  sumbitFileUploaderBtn.setAttribute('disabled', 'true');
  sumbitFileUploaderBtn.style.cursor = 'wait';
  sumbitFileUploaderBtn.style.opacity = '0.5';
  disableDropzoneEl.style.display = 'block';
}
function enableFileUploaderSubmitBtn() {
  sumbitFileUploaderBtn.setAttribute('disabled', 'false');
  sumbitFileUploaderBtn.style.cursor = 'pointer';
  sumbitFileUploaderBtn.style.opacity = '1';
  disableDropzoneEl.style.display = 'none';
}

function triggerEasyPayFileUpload(options) {
  trigger_system_summary('download');
  // trigger_system_summary('email');
  triggerGtagEvent('easy_pay_file_upload', options);
}

notConvFormSubmitBtn.addEventListener('click', e => {
  e.preventDefault();
  const validationResult = validateNotConvForm();
  if (!validationResult.valid) return handleInvalidDownload(validationResult.msg);

  vehicleValues = userSelections.vehicle.identification.vehicleValues;
  const dataToSend = {
    vehicle: {
      make: vehicleValues.make,
      year: vehicleValues.year,
      model: vehicleValues.model,
      description: vehicleValues.description,
      selectedFuel: userSelections.selectedFuel
    },
    userInfo: {
      username: userInfo.username,
      email: userInfo.email,
      phone: userInfo.phone,
      place: userSelections.location.place,
      sourceReferrerDomain
    }
  };

  notConvFormSubmitBtn.disabled = true;
  notConvFormSubmitBtn.value = 'Γίνεται αποστολή...';
  notConvFormSubmitBtn.style.cursor = 'wait';

  fetch(urlNotConvForm, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ data: dataToSend })
  })
    .then(res => res.json())
    .then(data => {
      notConvFormSubmitBtn.disabled = false;
      notConvFormSubmitBtn.value = 'Ενημερώστε με!';
      notConvFormSubmitBtn.style.cursor = 'pointer';

      if (data.status && data.status !== 200) {
        handleInvalidDownload(data?.messages[0] || 'Κάτι πήγε στραβά');
      } else {
        showSuccessNotConvForm();
        trigger_not_convertible_form_submit();
      }
    })
    .catch(e => {
      console.error('Error on Not Conv Form Fetch:', e);
      notConvFormSubmitBtn.disabled = false;
      notConvFormSubmitBtn.value = 'Ενημερώστε με!';
      notConvFormSubmitBtn.style.cursor = 'pointer';
    });
});

function validateNotConvForm() {
  if (!document.querySelector('.user-info-username').value)
    return { valid: false, msg: 'Απαιτείται ονοματεπώνυμο' };

  const userEmail = document.querySelector('.user-info-email').value;
  if (userEmail && !isEmail(userEmail)) return { valid: false, msg: 'Απαιτείται έγκυρο email' };

  const userPhone = document.querySelector('.user-info-phone').value;
  if (!userPhone) return { valid: false, msg: 'Απαιτείται αριθμός τηλεφώνου' };
  if (userPhone && (isNaN(userPhone) || userPhone.length !== 10))
    return { valid: false, msg: 'Απαιτείται έγκυρος αριθμός τηλεφώνου (10ψηφία)' };

  return { valid: true };
}

function showNotConvertibleFormContainer() {
  document.querySelector('#notConvertibleMakeImg').src = getMakeImgUrl(makeSelect.value);
  document.querySelector('#notConvertibleModelName').textContent =
    `${modelSelect.value} (${yearSelect.value})`;
  document.querySelector('.not-convertible-form-container').style.display = 'flex';
}

function showSuccessNotConvForm() {
  document.querySelector('.not-conv-raw-form').style.display = 'none';
  document.querySelector('.not-conv-success-container').style.display = 'flex';
}

function resetNotConvForm() {
  document.querySelector('.not-conv-raw-form').style.display = 'block';
  document.querySelector('.not-conv-success-container').style.display = 'none';
}

function trigger_not_convertible_form_submit() {
  triggerGtagEvent('not_convertible_form_submit', {
    selected_fuel: userSelections.selectedFuel,
    vehicle_make: userSelections.vehicle.identification.vehicleValues.make,
    vehicle_year: userSelections.vehicle.identification.vehicleValues.year,
    vehicle_model: userSelections.vehicle.identification.vehicleValues.model,
    vehicle_description: userSelections.vehicle.identification.vehicleValues.description,
    user_location: userSelections.location.place
  });
}

/* VIDEO JS */

// videojs.addLanguage('el', {
//   Play: 'Aναπαραγωγή',
//   Pause: 'Παύση',
//   'Current Time': 'Τρέχων χρόνος',
//   Duration: 'Συνολικός χρόνος',
//   'Remaining Time': 'Υπολοιπόμενος χρόνος',
//   'Play Video': 'Αναπαραγωγή',
//   Fullscreen: 'Πλήρης οθόνη',
//   'Exit Fullscreen': 'Έξοδος από πλήρη οθόνη',
//   Mute: 'Σίγαση',
//   Unmute: 'Kατάργηση σίγασης',
//   'Playback Rate': 'Ρυθμός αναπαραγωγής',
//   Subtitles: 'Υπότιτλοι',
//   'subtitles off': 'απόκρυψη υπότιτλων',
//   Captions: 'Λεζάντες',
//   'captions off': 'απόκρυψη λεζάντων',
//   'Close Modal Dialog': 'Κλείσιμο παραθύρου',
//   'You aborted the media playback': 'Ακυρώσατε την αναπαραγωγή',
//   'A network error caused the media download to fail part-way.':
//     'Ένα σφάλμα δικτύου προκάλεσε την αποτυχία μεταφόρτωσης του αρχείου προς αναπαραγωγή.',
//   'The media could not be loaded, either because the server or network failed or because the format is not supported.':
//     'Το αρχείο προς αναπαραγωγή δεν ήταν δυνατό να φορτωθεί είτε γιατί υπήρξε σφάλμα στον διακομιστή ή το δίκτυο, είτε γιατί ο τύπος του αρχείου δεν υποστηρίζεται.',
//   'The media playback was aborted due to a corruption problem or because the media used features your browser did not support.':
//     'Η αναπαραγωγή ακυρώθηκε είτε λόγω κατεστραμμένου αρχείου, είτε γιατί το αρχείο απαιτεί λειτουργίες που δεν υποστηρίζονται από το πρόγραμμα περιήγησης που χρησιμοποιείτε.',
//   'No compatible source was found for this media.':
//     'Δεν βρέθηκε συμβατή πηγή αναπαραγωγής για το συγκεκριμένο αρχείο.',
//   'The media is encrypted and we do not have the keys to decrypt it.':
//     'Το αρχείο προς αναπαραγωγή είναι κρυπτογραφημένo και δεν υπάρχουν τα απαραίτητα κλειδιά αποκρυπτογράφησης.',
//   Close: 'Κλείσιμο',
//   'Modal Window': 'Aναδυόμενο παράθυρο',
//   'This is a modal window': 'Το παρών είναι ένα αναδυόμενο παράθυρο',
//   'This modal can be closed by pressing the Escape key or activating the close button.':
//     'Αυτό το παράθυρο μπορεί να εξαφανιστεί πατώντας το πλήκτρο Escape ή πατώντας το κουμπί κλεισίματος.',
//   ', opens captions settings dialog': ', εμφανίζει τις ρυθμίσεις για τις λεζάντες',
//   ', opens subtitles settings dialog': ', εμφανίζει τις ρυθμίσεις για τους υπότιτλους',
//   ', opens descriptions settings dialog': ', εμφανίζει τις ρυθμίσεις για τις περιγραφές',
//   ', selected': ', επιλεγμένο',
//   'Picture-in-Picture': 'Προβολή σε παράθυρο'
// });

// let bigPlayBtn, heroVideo, heroVideoContainer;

// let videoStarted = false;

// const player = videojs('heroVideo', {
//   language: 'el',
//   controls: false,
//   loop: false,
//   playsinline: true,
//   fluid: true,
//   muted: true,
//   autoplay: true,
//   controlBar: {
//     fullscreenToggle: !isMobile()
//   },
//   userActions: {
//     doubleClick: !isMobile()
//   }
// });

// let interval = null;

// player.on('ready', function () {
//   bigPlayBtn = document.querySelector('.vjs-big-play-button');
//   heroVideo = document.querySelector('#heroVideo');
//   heroVideoContainer = document.querySelector('#heroVideoContainer');

//   heroVideoContainer.addEventListener('click', clickVideoFn);
//   heroVideoContainer.addEventListener('touchstart', clickVideoFn);

//   bigPlayBtn.style.display = 'block';
//   heroVideo.style.cursor = 'pointer';

//   interval = setInterval(() => {
//     player.currentTime(0);
//   }, 8000);
// });

// player.on('fullscreenchange', function () {
//   if (isMobile()) {
//     if (player.isFullscreen()) {
//       player.exitFullscreen();
//     }
//   }
// });

// function clickVideoFn(e) {
//   bigPlayBtn.style.display = 'none';
//   heroVideo.style.cursor = 'default';
//   if (interval) {
//     clearInterval(interval);
//     interval = null;
//     player.controls(true);
//     player.muted(false);
//     player.currentTime(0);

//     if (!i0) {
//       // console.log('send 0%');
//       trigger_video_watch_time({ video_id: 'heroVideo', watch_time: 0 });
//       i0 = true;
//     }
//     setTimeout(() => {
//       player.play();
//     }, 50);
//   }
// }

// player.reloadSourceOnError({
//   getSource: function (reload) {
//     reload({
//       src: 'https://drive.google.com/uc?id=12Gj4M3K3QpSZdp-agOoKOwL8C60Czry0&authuser=0&export=download',
//       type: 'video/mp4'
//     });
//     // reload({
//     //   src: 'https://drive.google.com/uc?id=1quxLrbad-IpcanZA7fEZC2izRdsCbjiD&authuser=0&export=download',
//     //   type: 'video/mp4'
//     // });
//   },
// t  errorInterval: 1
// });

// let i0 = false,
//   i25 = false,
//   i50 = false,
//   i75 = false,
//   i100 = false;
// const video = document.querySelector('#heroVideo video');
// video.addEventListener('timeupdate', event => {
//   const currentTime = video.currentTime;
//   const duration = video.duration;

//   if (currentTime > 0.25 * duration) {
//     if (!i25) {
//       // console.log('send 25%');
//       trigger_video_watch_time({ video_id: 'heroVideo', watch_time: 25 });
//       i25 = true;
//     }
//   }
//   if (currentTime > 0.5 * duration) {
//     if (!i50) {
//       // console.log('send 50%');
//       trigger_video_watch_time({ video_id: 'heroVideo', watch_time: 50 });
//       i50 = true;
//     }
//   }
//   if (currentTime > 0.75 * duration) {
//     if (!i75) {
//       // console.log('send 75%');
//       trigger_video_watch_time({ video_id: 'heroVideo', watch_time: 75 });
//       i75 = true;
//     }
//   }
//   if (currentTime > 0.9 * duration) {
//     if (!i100) {
//       // console.log('send 100%');
//       trigger_video_watch_time({ video_id: 'heroVideo', watch_time: 100 });
//       i100 = true;
//     }
//   }
// });

// function trigger_video_watch_time(options) {
//   triggerGtagEvent('video_watch_time', options);//
// }
/* VIDEO JS */

/* Ai */
const MAX_AI_QUESTION_LENGTH = 4000;
let aiChatHistory = [];
let aiSuggestedQuestionsContainer;
let aiSuggestedQuestionTooltip;
let activeAiSuggestedQuestionChip;

let aiConversationId = sessionStorage.getItem('aiConvId');

if (!aiConversationId) {
  aiConversationId = crypto.randomUUID();
  sessionStorage.setItem('aiConvId', aiConversationId);
}

function initAi() {
  showOrHideAi();
  if (!enableAi) return;
  initAiSidebar();
}

function showOrHideAi() {
  const aiDivBlockStep1 = document.querySelector('.ai-div-block-step1');
  const aiChatToggleButtons = document.querySelectorAll('.ai-chat-toggle');
  const aiSidebar = document.querySelector('#aiSidebar');
  if (!enableAi) {
    aiDivBlockStep1.style.display = 'none';
    aiChatToggleButtons.forEach(button => {
      button.style.display = 'none';
    });
    aiSidebar.style.display = 'none';
    return;
  }
  aiDivBlockStep1.style.display = 'flex';
  aiChatToggleButtons.forEach(button => {
    button.style.display = 'flex';
  });
  aiSidebar.style.display = 'block';
}

function initAiSidebar() {
  const aiChatToggleButtons = document.querySelectorAll('.ai-chat-toggle');
  const aiSidebar = document.querySelector('#aiSidebar');
  const aiCloseSidebarBtn = document.querySelector('#aiCloseSidebarBtn');
  const chatContainer = document.querySelector('#chatContainer');

  aiChatToggleButtons.forEach(button => {
    button.addEventListener('click', () => {
      aiSidebar.classList.toggle('is_open');
      if (aiSidebar.classList.contains('is_open')) {
        const chatBody = document.querySelector('.ai-chat-body');
        chatBody.scrollTo({ top: chatBody.scrollHeight, behavior: 'smooth' });
        focusAiQuestionInput();
        requestAnimationFrame(() => {
          triggerAiChatAttention(document.querySelector('#email-form-12'));
        });
      }
    });
  });
  aiCloseSidebarBtn.addEventListener('click', () => {
    aiSidebar.classList.remove('is_open');
  });

  chatContainer.style.display = 'none';
  chatContainer.innerHTML = '';

  document.querySelectorAll('.suggested_ai_question').forEach(qstn => {
    qstn.addEventListener('click', async () => {
      console.log('clicked suggested question', qstn.textContent);
      await submitAiQuestion(qstn.textContent);
    });
  });

  initAiSearchBar();
}

function initAiSearchBar() {
  const aiTextArea = document.querySelector('#aiTextArea');
  const aiSendBtn = document.querySelector('#aiSendBtn');
  document.querySelectorAll('.ai-container').forEach(container => {
    container.addEventListener('click', event => {
      if (
        event.target.closest(
          'button, a, input, textarea, select, [role="button"], [contenteditable="true"], .suggested_ai_question, .ai-chat-body, .ai-image-lightbox'
        )
      ) {
        return;
      }

      focusAiQuestionInput();
    });
  });

  const composer = aiSendBtn.closest('form') || aiTextArea.parentElement;
  aiSuggestedQuestionsContainer = document.createElement('div');
  aiSuggestedQuestionsContainer.classList.add('ai-suggested-questions');
  aiSuggestedQuestionsContainer.setAttribute('role', 'group');
  aiSuggestedQuestionsContainer.setAttribute('aria-label', 'Προτεινόμενες ερωτήσεις');
  aiSuggestedQuestionsContainer.hidden = true;
  composer.parentElement.insertBefore(aiSuggestedQuestionsContainer, composer);

  aiSuggestedQuestionTooltip = document.createElement('div');
  aiSuggestedQuestionTooltip.id = 'aiSuggestedQuestionTooltip';
  aiSuggestedQuestionTooltip.classList.add('ai-suggested-question-tooltip');
  aiSuggestedQuestionTooltip.setAttribute('role', 'tooltip');
  document.body.appendChild(aiSuggestedQuestionTooltip);

  window.addEventListener('resize', positionAiSuggestedQuestionTooltip);
  window.addEventListener('scroll', positionAiSuggestedQuestionTooltip, true);

  aiTextArea.maxLength = MAX_AI_QUESTION_LENGTH;
  aiSendBtn.classList.remove('active');

  aiTextArea.addEventListener('input', async e => {
    if (aiTextArea.value.length > MAX_AI_QUESTION_LENGTH) {
      aiTextArea.value = aiTextArea.value.slice(0, MAX_AI_QUESTION_LENGTH);
    }
    if (aiTextArea.value.trim().length) {
      aiSendBtn.classList.add('active');
    } else {
      aiSendBtn.classList.remove('active');
    }
  });

  aiTextArea.addEventListener('keydown', async e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const question = aiTextArea.value.trim();
      if (!question) return;
      aiSendBtn.click();
    }
  });

  aiSendBtn.addEventListener('click', async () => {
    const question = aiTextArea.value.trim().slice(0, MAX_AI_QUESTION_LENGTH);
    if (!question) return;
    clearSuggestedQuestions();
    aiSendBtn.classList.remove('active');
    aiTextArea.value = '';
    await submitAiQuestion(question);
  });
}

function focusAiQuestionInput() {
  const aiTextArea = document.querySelector('#aiTextArea');
  const aiSidebar = document.querySelector('#aiSidebar');
  if (!aiTextArea) return;

  if (aiSidebar && !aiSidebar.classList.contains('is_open')) {
    aiSidebar.classList.add('is_open');
    requestAnimationFrame(() => {
      triggerAiChatAttention(document.querySelector('#email-form-12'));
    });
  }

  requestAnimationFrame(() => {
    aiTextArea.focus();
    aiTextArea.setSelectionRange(aiTextArea.value.length, aiTextArea.value.length);
  });
}

function triggerAiChatAttention(element) {
  if (!element) return;
  element.classList.remove('ai-chat-attention');
  void element.offsetWidth;
  element.classList.add('ai-chat-attention');
}

function setAiQuestionInput(question, focus = false) {
  const aiTextArea = document.querySelector('#aiTextArea');
  if (!aiTextArea) return;

  aiTextArea.value = question;
  aiTextArea.dispatchEvent(new Event('input', { bubbles: true }));
  aiTextArea.setSelectionRange(aiTextArea.value.length, aiTextArea.value.length);
  if (focus) aiTextArea.focus();
}

function appendInlineMarkdown(element, markdown) {
  const template = document.createElement('template');
  const escapedMarkdown = markdown.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  template.innerHTML = DOMPurify.sanitize(marked.parseInline(escapedMarkdown), {
    ALLOWED_TAGS: ['a', 'br', 'code', 'del', 'em', 'strong'],
    ALLOWED_ATTR: ['href', 'title']
  });

  template.content.querySelectorAll('a[href]').forEach(anchor => {
    const isSamePageAnchor = anchor.getAttribute('href').trim().startsWith('#');
    if (isSamePageAnchor) {
      anchor.removeAttribute('target');
    } else {
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
    }
  });

  element.appendChild(template.content);
}

function renderMarkdownResponse(markdown, element, options = {}) {
  const template = document.createElement('template');
  template.innerHTML = DOMPurify.sanitize(marked.parse(markdown));

  if (options.excludeImages) {
    template.content.querySelectorAll('img').forEach(image => image.remove());
  }

  template.content.querySelectorAll('a[href]').forEach(anchor => {
    const isSamePageAnchor = anchor.getAttribute('href').trim().startsWith('#');

    if (isSamePageAnchor) {
      anchor.removeAttribute('target');
    } else {
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
    }
  });

  template.content.querySelectorAll('img[src]').forEach(image => {
    const imageUrl = getPublicHttpsImageUrl(image.getAttribute('src'));
    if (!imageUrl) {
      image.remove();
      return;
    }

    image.src = imageUrl;
    image.loading = 'lazy';
    image.decoding = 'async';
    image.referrerPolicy = 'no-referrer';
  });

  element.replaceChildren(template.content);
}

function waitForAiAnswerBlockAnimation(element) {
  return new Promise(resolve => {
    let timeoutId;
    const isStep1ChatPrompt = element.matches('.ai-step1-chat-prompt.ai-chat-attention');
    const finish = () => {
      clearTimeout(timeoutId);
      resolve();
    };

    const handleAnimationEnd = event => {
      if (event.target !== element) return;
      if (isStep1ChatPrompt && event.animationName !== 'ai-chat-border-orbit') return;
      element.removeEventListener('animationend', handleAnimationEnd);
      finish();
    };

    element.addEventListener('animationend', handleAnimationEnd);
    timeoutId = setTimeout(finish, isStep1ChatPrompt ? 1300 : 650);
  });
}

async function revealAiAnswerBlocks(element) {
  const blocks = Array.from(element.children);
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  blocks.forEach(block => block.classList.add('ai-answer-block--pending'));

  for (const [index, block] of blocks.entries()) {
    block.classList.remove('ai-answer-block--pending');
    block.classList.add('ai-answer-block--revealing');
    if (block.classList.contains('ai-step1-chat-prompt')) {
      triggerAiChatAttention(block);
    }
    if (index > 0 && element.closest('#chatContainer')) scrollAiChatForAnswer(element);
    await waitForAiAnswerBlockAnimation(block);
  }
}

const aiChatScrollStoppedAnswers = new WeakSet();

function scrollAiChatForAnswer(answerElement) {
  const chatBody = document.querySelector('.ai-chat-body');
  if (
    !chatBody ||
    !answerElement ||
    !answerElement.isConnected ||
    aiChatScrollStoppedAnswers.has(answerElement)
  ) {
    return;
  }

  requestAnimationFrame(() => {
    if (aiChatScrollStoppedAnswers.has(answerElement) || !answerElement.isConnected) return;

    const answerRow = answerElement.closest('.ai-chat-row');
    const questionRow = answerRow && answerRow.previousElementSibling;
    const question = questionRow && questionRow.querySelector('.ai-question');
    const maxScrollTop = Math.max(0, chatBody.scrollHeight - chatBody.clientHeight);

    if (!question) {
      chatBody.scrollTo({ top: maxScrollTop, behavior: 'smooth' });
      return;
    }

    const questionTop = question.getBoundingClientRect().top - chatBody.getBoundingClientRect().top;
    const topInset = 16;
    if (questionTop <= topInset) {
      aiChatScrollStoppedAnswers.add(answerElement);
      return;
    }

    const questionAlignedScrollTop = chatBody.scrollTop + questionTop - topInset;
    const targetScrollTop = Math.min(maxScrollTop, questionAlignedScrollTop);
    chatBody.scrollTo({ top: targetScrollTop, behavior: 'smooth' });

    if (questionAlignedScrollTop <= maxScrollTop) {
      aiChatScrollStoppedAnswers.add(answerElement);
    }
  });
}

function scrollAiChatToLatestAnswer(answerElement) {
  const chatBody = document.querySelector('.ai-chat-body');
  if (!chatBody || !answerElement.closest('#chatContainer')) return;

  scrollAiChatForAnswer(answerElement);

  answerElement.querySelectorAll('img:not(.ai-image-lightbox__image)').forEach(image => {
    if (
      image.complete ||
      image.closest('.ai-answer-block--pending, .ai-partner-card__slide[hidden]')
    ) {
      return;
    }

    image.addEventListener(
      'load',
      () => {
        if (!image.closest('.ai-answer-block--pending, .ai-partner-card__slide[hidden]')) {
          scrollAiChatForAnswer(answerElement);
        }
      },
      { once: true }
    );
  });
}

function isValidChartBlock(block) {
  const isValidChart =
    typeof block.title === 'string' &&
    ['bar', 'line', 'area', 'doughnut'].includes(block.chartType) &&
    Array.isArray(block.labels) &&
    block.labels.length > 0 &&
    block.labels.every(label => typeof label === 'string') &&
    typeof block.unit === 'string' &&
    Array.isArray(block.series) &&
    block.series.length > 0 &&
    block.series.every(
      series =>
        series &&
        typeof series.name === 'string' &&
        Array.isArray(series.values) &&
        series.values.length === block.labels.length &&
        series.values.every(value => typeof value === 'number' && Number.isFinite(value))
    );

  if (!isValidChart) return false;
  if (block.chartType !== 'doughnut') return true;

  return block.series.length === 1 && block.series[0].values.every(value => value >= 0);
}

function getStructuredActionHref(action) {
  switch (action) {
    case 'go_to_vehicle_selection':
      return '#hero';
    case 'go_to_calculator':
      return '#calculator';
    case 'go_to_payment_options':
      return '#easy-pay';
    default:
      return null;
  }
}

function getLinkActionHref(url) {
  if (typeof url !== 'string') return null;

  try {
    const parsedUrl = new URL(url);
    if (!['http:', 'https:'].includes(parsedUrl.protocol) || parsedUrl.pathname === '/') {
      return null;
    }
    return parsedUrl.href;
  } catch (error) {
    return null;
  }
}

function createSvgElement(tagName, attributes) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tagName);
  Object.entries(attributes).forEach(([name, value]) => {
    element.setAttribute(name, String(value));
  });
  return element;
}

function createStructuredActionLink(label, href, external = false) {
  const link = document.createElement('a');
  link.classList.add('ai-structured-action');
  link.href = href;
  if (external) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }

  const icon = createSvgElement('svg', {
    viewBox: '0 0 20 24',
    'aria-hidden': 'true',
    focusable: 'false'
  });
  icon.classList.add('ai-structured-action__icon');
  icon.appendChild(
    createSvgElement('path', {
      d: 'M4 2.5v16l4.2-4.1 3.1 6 2.1-1.1-3.1-6h6.2L4 2.5z'
    })
  );
  const labelElement = document.createElement('span');
  labelElement.textContent = label;
  link.append(icon, labelElement);
  return link;
}

function appendChartTooltip(svg, x, y, plotBottom, seriesName, label, value, unit) {
  const formattedValue = new Intl.NumberFormat('el-GR', {
    maximumFractionDigits: 2
  }).format(value);
  const shorten = text => (text.length > 32 ? `${text.slice(0, 29)}…` : text);
  const firstLine = shorten(`${seriesName} · ${label}`);
  const secondLine = shorten(`${formattedValue} ${unit}`);
  const tooltipWidth = Math.min(300, Math.max(firstLine.length, secondLine.length) * 8 + 28);
  const tooltipX = Math.max(4, Math.min(x - tooltipWidth / 2, 636 - tooltipWidth));
  const tooltipY = Math.max(4, Math.min(y - 68, plotBottom - 64));
  const tooltip = createSvgElement('g', {
    transform: `translate(${tooltipX} ${tooltipY})`,
    'aria-hidden': 'true'
  });
  tooltip.classList.add('ai-structured-chart__tooltip');

  const background = createSvgElement('rect', {
    width: tooltipWidth,
    height: 60,
    rx: 9
  });
  background.classList.add('ai-structured-chart__tooltip-background');
  tooltip.appendChild(background);

  const title = createSvgElement('text', { x: 14, y: 23 });
  title.classList.add('ai-structured-chart__tooltip-title');
  title.textContent = firstLine;
  tooltip.appendChild(title);

  const detail = createSvgElement('text', { x: 14, y: 47 });
  detail.classList.add('ai-structured-chart__tooltip-value');
  detail.textContent = secondLine;
  tooltip.appendChild(detail);
  svg.appendChild(tooltip);
  return tooltip;
}

function bindChartTooltip(target, tooltip) {
  target.addEventListener('pointerenter', () => {
    tooltip.classList.add('is-active');
  });
  target.addEventListener('pointerleave', () => {
    tooltip.classList.remove('is-active');
  });
}

function renderChartBlock(block) {
  const figure = document.createElement('figure');
  figure.classList.add('ai-structured-chart');

  const caption = document.createElement('figcaption');
  appendInlineMarkdown(caption, block.title);
  const unit = document.createElement('span');
  unit.classList.add('ai-structured-chart__unit');
  unit.textContent = block.unit;
  caption.appendChild(unit);
  figure.appendChild(caption);

  const legend = document.createElement('div');
  legend.classList.add('ai-structured-chart__legend');
  const legendItems =
    block.chartType === 'doughnut'
      ? block.labels.map((label, index) => ({
          name: `${label} · ${new Intl.NumberFormat('el-GR', {
            maximumFractionDigits: 2
          }).format(block.series[0].values[index])} ${block.unit}`,
          colorIndex: index
        }))
      : block.series.map((series, index) => ({
          name: series.name,
          colorIndex: index
        }));
  legendItems.forEach(itemData => {
    const item = document.createElement('div');
    const swatch = document.createElement('span');
    const label = document.createElement('span');
    item.classList.add('ai-structured-chart__legend-item');
    swatch.classList.add(
      'ai-structured-chart__swatch',
      `ai-chart-series--${itemData.colorIndex % 6}`
    );
    swatch.setAttribute('aria-hidden', 'true');
    label.textContent = itemData.name;
    item.append(swatch, label);
    legend.appendChild(item);
  });
  figure.appendChild(legend);

  const svg = createSvgElement('svg', {
    viewBox: '0 0 640 300',
    role: 'img',
    'aria-label': `${block.title} (${block.unit})`
  });
  svg.classList.add('ai-structured-chart__svg');
  const svgTitle = createSvgElement('title', {});
  svgTitle.textContent = `${block.title} (${block.unit})`;
  svg.appendChild(svgTitle);
  const tooltipLayer = createSvgElement('g', {});
  tooltipLayer.classList.add('ai-structured-chart__tooltip-layer');

  if (block.chartType === 'doughnut') {
    const series = block.series[0];
    const total = series.values.reduce((sum, value) => sum + value, 0);
    const formattedTotal = new Intl.NumberFormat('el-GR', {
      maximumFractionDigits: 2
    }).format(total);
    svg.setAttribute('aria-label', `${block.title}: ${formattedTotal} ${block.unit}`);

    const centerX = 320;
    const centerY = 150;
    const radius = 82;
    const circumference = 2 * Math.PI * radius;
    const gapSize = 3;
    let offset = 0;

    if (total > 0) {
      const depthRing = createSvgElement('circle', {
        cx: centerX,
        cy: centerY,
        r: radius,
        transform: 'translate(0 7)'
      });
      depthRing.classList.add('ai-structured-chart__doughnut-depth');
      svg.appendChild(depthRing);
    }

    const centerDisc = createSvgElement('circle', {
      cx: centerX,
      cy: centerY,
      r: 53
    });
    centerDisc.classList.add('ai-structured-chart__doughnut-center');
    svg.appendChild(centerDisc);

    if (total === 0) {
      const emptyRing = createSvgElement('circle', {
        cx: centerX,
        cy: centerY,
        r: radius
      });
      emptyRing.classList.add('ai-structured-chart__doughnut-empty');
      svg.appendChild(emptyRing);
    } else {
      series.values.forEach((value, index) => {
        const segmentLength = (value / total) * circumference;
        const visibleLength = Math.max(0, segmentLength - gapSize);
        if (visibleLength > 0) {
          const segment = createSvgElement('circle', {
            cx: centerX,
            cy: centerY,
            r: radius,
            'stroke-dasharray': `${visibleLength} ${circumference - visibleLength}`,
            'stroke-dashoffset': -offset
          });
          segment.classList.add(
            'ai-structured-chart__doughnut-segment',
            `ai-chart-series--${index % 6}`
          );
          const segmentTitle = createSvgElement('title', {});
          segmentTitle.textContent = `${block.labels[index]}: ${value} ${block.unit}`;
          segment.appendChild(segmentTitle);
          svg.appendChild(segment);

          const middleAngle = (offset + segmentLength / 2) / radius - Math.PI / 2;
          const tooltip = appendChartTooltip(
            tooltipLayer,
            centerX + Math.cos(middleAngle) * radius,
            centerY + Math.sin(middleAngle) * radius,
            238,
            series.name,
            block.labels[index],
            value,
            block.unit
          );
          bindChartTooltip(segment, tooltip);
        }
        offset += segmentLength;
      });
    }

    const totalLabel = createSvgElement('text', {
      x: centerX,
      y: centerY - 2,
      'text-anchor': 'middle'
    });
    totalLabel.classList.add('ai-structured-chart__doughnut-total');
    totalLabel.textContent = formattedTotal;
    svg.appendChild(totalLabel);

    const unitLabel = createSvgElement('text', {
      x: centerX,
      y: centerY + 19,
      'text-anchor': 'middle'
    });
    unitLabel.classList.add('ai-structured-chart__doughnut-unit');
    unitLabel.textContent = block.unit;
    svg.appendChild(unitLabel);
    svg.appendChild(tooltipLayer);

    figure.appendChild(svg);
    return figure;
  }

  const plot = { left: 58, top: 20, width: 566, height: 218 };
  const plotBottom = plot.top + plot.height;
  const values = block.series.reduce((allValues, series) => allValues.concat(series.values), []);
  const minValue = values.reduce((minimum, value) => Math.min(minimum, value), 0);
  const dataMaxValue = values.reduce((maximum, value) => Math.max(maximum, value), 0);
  const maxValue = dataMaxValue === minValue ? minValue + 1 : dataMaxValue;
  const valueRange = maxValue - minValue;
  const yForValue = value => plot.top + ((maxValue - value) / valueRange) * plot.height;
  const zeroY = yForValue(0);

  for (let tick = 0; tick <= 4; tick++) {
    const value = maxValue - (valueRange * tick) / 4;
    const y = yForValue(value);
    const gridLine = createSvgElement('line', {
      x1: plot.left,
      y1: y,
      x2: plot.left + plot.width,
      y2: y
    });
    gridLine.classList.add('ai-structured-chart__grid-line');
    svg.appendChild(gridLine);

    const tickLabel = createSvgElement('text', {
      x: plot.left - 8,
      y: y + 4,
      'text-anchor': 'end'
    });
    tickLabel.classList.add('ai-structured-chart__axis-label');
    tickLabel.textContent = new Intl.NumberFormat('el-GR', {
      maximumFractionDigits: 2
    }).format(value);
    svg.appendChild(tickLabel);
  }

  const zeroLine = createSvgElement('line', {
    x1: plot.left,
    y1: zeroY,
    x2: plot.left + plot.width,
    y2: zeroY
  });
  zeroLine.classList.add('ai-structured-chart__zero-line');
  svg.appendChild(zeroLine);

  const slotWidth = plot.width / block.labels.length;
  block.labels.forEach((label, labelIndex) => {
    const x = plot.left + (labelIndex + 0.5) * slotWidth;
    const maxLabelLength = Math.max(4, Math.floor(slotWidth / 7));
    const displayLabel =
      label.length > maxLabelLength ? `${label.slice(0, maxLabelLength - 1)}…` : label;
    const labelElement = createSvgElement('text', {
      x,
      y: plotBottom + 22,
      'text-anchor': 'middle'
    });
    labelElement.classList.add('ai-structured-chart__axis-label');
    labelElement.textContent = displayLabel;
    const labelTitle = createSvgElement('title', {});
    labelTitle.textContent = label;
    labelElement.appendChild(labelTitle);
    svg.appendChild(labelElement);
  });

  const interactivePoints = [];
  block.series.forEach((series, seriesIndex) => {
    const seriesClass = `ai-chart-series--${seriesIndex % 6}`;
    if (block.chartType === 'bar') {
      const groupWidth = slotWidth * 0.72;
      const barWidth = groupWidth / block.series.length;
      series.values.forEach((value, labelIndex) => {
        const valueY = yForValue(value);
        const bar = createSvgElement('rect', {
          x:
            plot.left +
            labelIndex * slotWidth +
            (slotWidth - groupWidth) / 2 +
            seriesIndex * barWidth,
          y: Math.min(valueY, zeroY),
          width: Math.max(1, barWidth - 2),
          height: Math.max(1, Math.abs(zeroY - valueY))
        });
        bar.classList.add('ai-structured-chart__bar', seriesClass);
        const barTitle = createSvgElement('title', {});
        barTitle.textContent = `${series.name}: ${block.labels[labelIndex]} ${value} ${block.unit}`;
        bar.appendChild(barTitle);
        svg.appendChild(bar);
        const tooltip = appendChartTooltip(
          tooltipLayer,
          plot.left + labelIndex * slotWidth + slotWidth / 2,
          Math.min(valueY, zeroY),
          plotBottom,
          series.name,
          block.labels[labelIndex],
          value,
          block.unit
        );
        bindChartTooltip(bar, tooltip);
      });
    } else {
      const points = series.values.map((value, labelIndex) => ({
        x: plot.left + (labelIndex + 0.5) * slotWidth,
        y: yForValue(value)
      }));
      const pathData = points
        .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
        .join(' ');
      let area;

      if (block.chartType === 'area') {
        const areaPathData = [
          `M ${points[0].x} ${zeroY}`,
          ...points.map(point => `L ${point.x} ${point.y}`),
          `L ${points[points.length - 1].x} ${zeroY}`,
          'Z'
        ].join(' ');
        area = createSvgElement('path', { d: areaPathData });
        area.classList.add('ai-structured-chart__area', seriesClass);
        svg.appendChild(area);
      }

      const line = createSvgElement('path', { d: pathData });
      line.classList.add('ai-structured-chart__line', seriesClass);
      const lineTitle = createSvgElement('title', {});
      lineTitle.textContent = series.name;
      line.appendChild(lineTitle);
      svg.appendChild(line);

      series.values.forEach((value, labelIndex) => {
        const chartPoint = points[labelIndex];
        const point = createSvgElement('circle', {
          cx: chartPoint.x,
          cy: chartPoint.y,
          r: 4
        });
        point.classList.add('ai-structured-chart__point', seriesClass);
        const pointTitle = createSvgElement('title', {});
        pointTitle.textContent = `${series.name}: ${block.labels[labelIndex]} ${value} ${block.unit}`;
        point.appendChild(pointTitle);
        svg.appendChild(point);
        const tooltip = appendChartTooltip(
          tooltipLayer,
          chartPoint.x,
          chartPoint.y,
          plotBottom,
          series.name,
          block.labels[labelIndex],
          value,
          block.unit
        );
        interactivePoints.push({ x: chartPoint.x, y: chartPoint.y, point, tooltip, line, area });
      });
    }
  });

  svg.appendChild(tooltipLayer);

  let activeInteractivePoint;
  svg.addEventListener('pointermove', event => {
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const pointerX = ((event.clientX - rect.left) / rect.width) * 640;
    const pointerY = ((event.clientY - rect.top) / rect.height) * 300;
    const hitRadius = Math.min(48, Math.max(12, (30 * 640) / rect.width));
    let nearestPoint;
    let nearestDistance = hitRadius;

    interactivePoints.forEach(chartPoint => {
      const distance = Math.hypot(chartPoint.x - pointerX, chartPoint.y - pointerY);
      if (distance < nearestDistance) {
        nearestPoint = chartPoint;
        nearestDistance = distance;
      }
    });

    if (nearestPoint === activeInteractivePoint) return;
    if (activeInteractivePoint) {
      activeInteractivePoint.point.classList.remove('is-active');
      activeInteractivePoint.tooltip.classList.remove('is-active');
      activeInteractivePoint.line.classList.remove('is-active');
      if (activeInteractivePoint.area) {
        activeInteractivePoint.area.classList.remove('is-active');
      }
    }

    activeInteractivePoint = nearestPoint;
    if (activeInteractivePoint) {
      activeInteractivePoint.point.classList.add('is-active');
      activeInteractivePoint.tooltip.classList.add('is-active');
      activeInteractivePoint.line.classList.add('is-active');
      if (activeInteractivePoint.area) {
        activeInteractivePoint.area.classList.add('is-active');
      }
    }
  });
  svg.addEventListener('pointerleave', () => {
    if (!activeInteractivePoint) return;
    activeInteractivePoint.point.classList.remove('is-active');
    activeInteractivePoint.tooltip.classList.remove('is-active');
    activeInteractivePoint.line.classList.remove('is-active');
    if (activeInteractivePoint.area) {
      activeInteractivePoint.area.classList.remove('is-active');
    }
    activeInteractivePoint = null;
  });

  figure.appendChild(svg);
  return figure;
}

function getPublicHttpsImageUrl(url) {
  if (typeof url !== 'string') return null;

  try {
    const parsedUrl = new URL(url);
    if (
      parsedUrl.protocol !== 'https:' ||
      !parsedUrl.hostname ||
      parsedUrl.username ||
      parsedUrl.password
    ) {
      return null;
    }
    return parsedUrl.href;
  } catch (error) {
    return null;
  }
}

function renderStructuredImage(block) {
  const imageUrl = getPublicHttpsImageUrl(block.url);
  if (!imageUrl || typeof block.alt !== 'string' || typeof block.caption !== 'string') {
    return null;
  }

  const figure = document.createElement('figure');
  figure.classList.add('ai-structured-image');
  const imageLabel = block.alt.trim() || block.caption.trim() || 'Προβολή εικόνας';

  const openButton = document.createElement('button');
  openButton.type = 'button';
  openButton.classList.add('ai-structured-image__open');
  openButton.setAttribute('aria-haspopup', 'dialog');
  openButton.setAttribute('aria-label', `Άνοιγμα εικόνας σε πλήρη οθόνη: ${imageLabel}`);

  const image = document.createElement('img');
  image.classList.add('ai-structured-image__img');
  image.src = imageUrl;
  image.alt = block.alt;
  image.loading = 'lazy';
  image.decoding = 'async';
  image.referrerPolicy = 'no-referrer';
  openButton.appendChild(image);
  figure.appendChild(openButton);

  if (block.caption.trim()) {
    const caption = document.createElement('figcaption');
    caption.textContent = block.caption;
    figure.appendChild(caption);
  }

  const dialog = document.createElement('dialog');
  dialog.classList.add('ai-image-lightbox');
  dialog.setAttribute('aria-label', block.caption.trim() || imageLabel);

  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.classList.add('ai-image-lightbox__close');
  closeButton.setAttribute('aria-label', 'Κλείσιμο εικόνας');
  closeButton.textContent = '×';

  const fullImage = document.createElement('img');
  fullImage.classList.add('ai-image-lightbox__image');
  fullImage.src = imageUrl;
  fullImage.alt = block.alt;
  fullImage.loading = 'lazy';
  fullImage.decoding = 'async';
  fullImage.referrerPolicy = 'no-referrer';

  dialog.append(closeButton, fullImage);
  if (block.caption.trim()) {
    const dialogCaption = document.createElement('p');
    dialogCaption.classList.add('ai-image-lightbox__caption');
    dialogCaption.textContent = block.caption;
    dialog.appendChild(dialogCaption);
  }

  openButton.addEventListener('click', () => dialog.showModal());
  closeButton.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  figure.appendChild(dialog);

  return figure;
}

function getPartnerWebsiteHref(website) {
  if (typeof website !== 'string' || !website.trim()) return null;

  try {
    const trimmedWebsite = website.trim();
    if (/^[\\/]/.test(trimmedWebsite) || /^[a-z][a-z\d+.-]*:\/\//i.test(trimmedWebsite)) {
      if (!/^https?:\/\//i.test(trimmedWebsite)) return null;
    }

    const websiteUrl = /^https?:\/\//i.test(trimmedWebsite)
      ? trimmedWebsite
      : `https://${trimmedWebsite}`;
    const parsedUrl = new URL(websiteUrl);
    if (
      !['http:', 'https:'].includes(parsedUrl.protocol) ||
      !parsedUrl.hostname ||
      parsedUrl.username ||
      parsedUrl.password
    ) {
      return null;
    }
    return parsedUrl.href;
  } catch (error) {
    return null;
  }
}

function getPartnerPhoneHref(phone) {
  if (typeof phone !== 'string' || !/^\+?[\d\s().-]+$/.test(phone.trim())) return null;

  const phoneNumber = phone.trim().replace(/[^\d+]/g, '');
  return /\d/.test(phoneNumber) ? `tel:${phoneNumber}` : null;
}

function getPartnerEmailHref(email) {
  if (typeof email !== 'string' || !/^[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}$/.test(email.trim())) {
    return null;
  }
  return `mailto:${email.trim()}`;
}

function appendPartnerDetail(container, label, value, href, external = false) {
  if (!value.trim()) return;

  const detail = document.createElement(href ? 'a' : 'div');
  detail.classList.add('ai-partner-card__contact');

  const labelElement = document.createElement('span');
  labelElement.classList.add('ai-partner-card__contact-label');
  labelElement.textContent = label;

  const valueElement = document.createElement('span');
  valueElement.classList.add('ai-partner-card__contact-value');
  valueElement.textContent = value;
  detail.append(labelElement, valueElement);

  if (href) {
    detail.href = href;
    detail.setAttribute('aria-label', `${label}: ${value}`);
    if (external) {
      detail.target = '_blank';
      detail.rel = 'noopener noreferrer';
    }
  }

  container.appendChild(detail);
}

function renderPartnerCarousel(images, partnerName) {
  const slides = images
    .map(image => {
      if (
        !image ||
        typeof image.url !== 'string' ||
        typeof image.alt !== 'string' ||
        typeof image.caption !== 'string'
      ) {
        return null;
      }

      const imageUrl = getPublicHttpsImageUrl(image.url);
      if (!imageUrl) return null;
      return { url: imageUrl, alt: image.alt, caption: image.caption };
    })
    .filter(Boolean)
    .map((image, index, validImages) => {
      const slide = renderStructuredImage(image);
      if (!slide) return null;
      const previewImage = slide.querySelector('.ai-structured-image__img');
      if (previewImage) previewImage.loading = 'eager';
      slide.classList.add('ai-partner-card__slide');
      slide.setAttribute('role', 'group');
      slide.setAttribute('aria-label', `Φωτογραφία ${index + 1} από ${validImages.length}`);
      slide.hidden = index !== 0;
      return slide;
    })
    .filter(Boolean);

  if (!slides.length) return null;

  const carousel = document.createElement('section');
  carousel.classList.add('ai-partner-card__carousel');
  carousel.setAttribute('role', 'region');
  carousel.setAttribute('aria-label', `Φωτογραφίες συνεργάτη ${partnerName}`);

  const viewport = document.createElement('div');
  viewport.classList.add('ai-partner-card__carousel-viewport');
  slides.forEach(slide => viewport.appendChild(slide));
  carousel.appendChild(viewport);

  if (slides.length > 1) {
    const controls = document.createElement('div');
    controls.classList.add('ai-partner-card__carousel-controls');
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', 'Χειριστήρια φωτογραφιών');

    const previousButton = document.createElement('button');
    previousButton.type = 'button';
    previousButton.classList.add('ai-partner-card__carousel-button');
    previousButton.setAttribute('aria-label', 'Προηγούμενη φωτογραφία');
    previousButton.textContent = '‹';

    const status = document.createElement('span');
    status.classList.add('ai-partner-card__carousel-status');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');

    const nextButton = document.createElement('button');
    nextButton.type = 'button';
    nextButton.classList.add('ai-partner-card__carousel-button');
    nextButton.setAttribute('aria-label', 'Επόμενη φωτογραφία');
    nextButton.textContent = '›';
    controls.append(previousButton, nextButton);

    viewport.setAttribute('role', 'group');
    viewport.setAttribute(
      'aria-label',
      'Φωτογραφίες. Χρησιμοποίησε τα αριστερά και δεξιά βέλη για αλλαγή.'
    );

    let activeSlide = 0;
    const updateCarousel = nextIndex => {
      activeSlide = (nextIndex + slides.length) % slides.length;
      slides.forEach((slide, index) => {
        slide.hidden = index !== activeSlide;
      });
      status.textContent = `${activeSlide + 1} / ${slides.length}`;
    };

    previousButton.addEventListener('click', () => updateCarousel(activeSlide - 1));
    nextButton.addEventListener('click', () => updateCarousel(activeSlide + 1));
    viewport.tabIndex = 0;
    viewport.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        updateCarousel(activeSlide + (event.key === 'ArrowRight' ? 1 : -1));
      }
    });

    let touchStartX = null;
    let suppressClick = false;
    viewport.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'mouse') touchStartX = event.clientX;
    });
    viewport.addEventListener('pointerup', event => {
      if (touchStartX === null) return;

      const swipeDistance = event.clientX - touchStartX;
      touchStartX = null;
      if (Math.abs(swipeDistance) < 45) return;

      updateCarousel(activeSlide + (swipeDistance < 0 ? 1 : -1));
      suppressClick = true;
      setTimeout(() => {
        suppressClick = false;
      }, 0);
    });
    viewport.addEventListener('pointercancel', () => {
      touchStartX = null;
    });
    viewport.addEventListener(
      'click',
      event => {
        if (!suppressClick) return;
        event.preventDefault();
        event.stopPropagation();
        suppressClick = false;
      },
      true
    );

    updateCarousel(0);
    viewport.appendChild(controls);
    carousel.appendChild(status);
  }

  return carousel;
}

function renderPartnerCard(block) {
  if (
    typeof block.pinId !== 'string' ||
    !block.pinId.trim() ||
    typeof block.name !== 'string' ||
    !block.name.trim() ||
    typeof block.address !== 'string' ||
    typeof block.region !== 'string' ||
    typeof block.phone !== 'string' ||
    typeof block.website !== 'string' ||
    typeof block.email !== 'string' ||
    typeof block.isStarred !== 'boolean' ||
    !Array.isArray(block.services) ||
    !block.services.every(service => typeof service === 'string') ||
    !Array.isArray(block.images)
  ) {
    return null;
  }

  const card = document.createElement('article');
  card.classList.add('ai-partner-card');
  card.dataset.pinId = block.pinId;

  const header = document.createElement('header');
  header.classList.add('ai-partner-card__header');

  const name = document.createElement('h3');
  name.classList.add('ai-partner-card__name');
  name.textContent = block.name;
  header.appendChild(name);

  if (block.isStarred) {
    const starred = document.createElement('span');
    starred.classList.add('ai-partner-card__starred');
    starred.setAttribute('aria-label', 'Αγαπημένος συνεργάτης');
    starred.title = 'Αγαπημένος συνεργάτης';
    starred.textContent = '★';
    header.appendChild(starred);
  }
  card.appendChild(header);

  const location = [block.address.trim(), block.region.trim()].filter(Boolean).join(' · ');
  if (location) {
    const locationElement = document.createElement('p');
    locationElement.classList.add('ai-partner-card__location');
    locationElement.textContent = location;
    card.appendChild(locationElement);
  }

  const contacts = document.createElement('div');
  contacts.classList.add('ai-partner-card__contacts');
  appendPartnerDetail(contacts, 'Τηλέφωνο', block.phone, getPartnerPhoneHref(block.phone));
  appendPartnerDetail(
    contacts,
    'Ιστότοπος',
    block.website,
    getPartnerWebsiteHref(block.website),
    true
  );
  appendPartnerDetail(contacts, 'Email', block.email, getPartnerEmailHref(block.email));
  if (contacts.childElementCount) card.appendChild(contacts);

  const services = block.services.map(service => service.trim()).filter(Boolean);
  if (services.length) {
    const serviceSection = document.createElement('div');
    serviceSection.classList.add('ai-partner-card__services');

    const serviceTitle = document.createElement('h4');
    serviceTitle.textContent = 'Υπηρεσίες';

    const serviceList = document.createElement('ul');
    serviceList.classList.add('ai-partner-card__service-list');
    services.forEach(service => {
      const serviceItem = document.createElement('li');
      serviceItem.textContent = service;
      serviceList.appendChild(serviceItem);
    });

    serviceSection.append(serviceTitle, serviceList);
    card.appendChild(serviceSection);
  }

  const carousel = renderPartnerCarousel(block.images, block.name);
  if (carousel) card.appendChild(carousel);

  return card;
}

function positionAiSuggestedQuestionTooltip() {
  if (!activeAiSuggestedQuestionChip || !aiSuggestedQuestionTooltip) return;

  const sidebar = document.querySelector('#aiSidebar');
  if (!sidebar) return;

  const sidebarRect = sidebar.getBoundingClientRect();
  const viewportLeft = Math.max(8, sidebarRect.left + 8);
  const viewportRight = Math.min(window.innerWidth - 8, sidebarRect.right - 8);
  const availableWidth = Math.max(0, viewportRight - viewportLeft);
  aiSuggestedQuestionTooltip.style.maxWidth = `${Math.min(320, availableWidth)}px`;
  aiSuggestedQuestionTooltip.style.display = 'block';

  const chipRect = activeAiSuggestedQuestionChip.getBoundingClientRect();
  const tooltipRect = aiSuggestedQuestionTooltip.getBoundingClientRect();
  const left = Math.min(
    Math.max(chipRect.left + (chipRect.width - tooltipRect.width) / 2, viewportLeft),
    viewportRight - tooltipRect.width
  );
  const preferredTop = chipRect.top - tooltipRect.height - 8;
  const top =
    preferredTop >= 8
      ? preferredTop
      : Math.min(chipRect.bottom + 8, window.innerHeight - tooltipRect.height - 8);

  aiSuggestedQuestionTooltip.style.left = `${Math.max(8, left)}px`;
  aiSuggestedQuestionTooltip.style.top = `${Math.max(8, top)}px`;
}

function showAiSuggestedQuestionTooltip(chip) {
  if (!aiSuggestedQuestionTooltip) return;
  activeAiSuggestedQuestionChip = chip;
  aiSuggestedQuestionTooltip.textContent = chip.dataset.tooltip;
  aiSuggestedQuestionTooltip.classList.add('is-visible');
  aiSuggestedQuestionTooltip.style.visibility = 'visible';
  chip.setAttribute('aria-describedby', aiSuggestedQuestionTooltip.id);
  positionAiSuggestedQuestionTooltip();
}

function hideAiSuggestedQuestionTooltip(chip) {
  if (!aiSuggestedQuestionTooltip || activeAiSuggestedQuestionChip !== chip) return;
  activeAiSuggestedQuestionChip = null;
  aiSuggestedQuestionTooltip.classList.remove('is-visible');
  aiSuggestedQuestionTooltip.style.display = 'none';
  aiSuggestedQuestionTooltip.style.visibility = 'hidden';
  chip.removeAttribute('aria-describedby');
}

function clearSuggestedQuestions() {
  if (!aiSuggestedQuestionsContainer) return;
  aiSuggestedQuestionsContainer.replaceChildren();
  aiSuggestedQuestionsContainer.hidden = true;
  if (activeAiSuggestedQuestionChip) {
    hideAiSuggestedQuestionTooltip(activeAiSuggestedQuestionChip);
  }
}

function renderSuggestedQuestions(suggestedQuestions, answerElement) {
  if (!answerElement.closest('#chatContainer')) return;
  clearSuggestedQuestions();
  if (!aiSuggestedQuestionsContainer || !Array.isArray(suggestedQuestions)) return;

  const questions = suggestedQuestions
    .filter(
      suggestion =>
        suggestion &&
        typeof suggestion.label === 'string' &&
        suggestion.label.trim() &&
        typeof suggestion.question === 'string' &&
        suggestion.question.trim()
    )
    .slice(0, 3);
  if (!questions.length) return;

  const title = document.createElement('span');
  title.classList.add('ai-suggested-questions__title');
  title.textContent = 'Προτεινόμενες ερωτήσεις';
  aiSuggestedQuestionsContainer.appendChild(title);

  questions.forEach(suggestion => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.classList.add('ai-suggested-question-chip');
    chip.textContent = suggestion.label;
    chip.setAttribute('aria-label', `${suggestion.label}. ${suggestion.question}`);
    chip.dataset.tooltip = suggestion.question;
    chip.addEventListener('pointerenter', () => {
      showAiSuggestedQuestionTooltip(chip);
    });
    chip.addEventListener('pointerleave', () => {
      if (!chip.matches(':focus')) hideAiSuggestedQuestionTooltip(chip);
    });
    chip.addEventListener('focus', () => {
      showAiSuggestedQuestionTooltip(chip);
    });
    chip.addEventListener('blur', () => {
      if (!chip.matches(':hover')) hideAiSuggestedQuestionTooltip(chip);
    });
    chip.addEventListener('click', () => {
      setAiQuestionInput(suggestion.question, true);
    });
    aiSuggestedQuestionsContainer.appendChild(chip);
  });

  aiSuggestedQuestionsContainer.hidden = false;
}

function renderStructuredAnswer(structuredAnswer, element, options = {}) {
  if (!structuredAnswer || !Array.isArray(structuredAnswer.blocks)) return false;

  const fragment = document.createDocumentFragment();
  let renderedBlockCount = 0;
  const excludedBlockTypes = Array.isArray(options.excludedBlockTypes)
    ? options.excludedBlockTypes
    : [];

  if (typeof structuredAnswer.title === 'string' && structuredAnswer.title.trim()) {
    const title = document.createElement('h2');
    title.classList.add('ai-structured-title');
    appendInlineMarkdown(title, structuredAnswer.title);
    fragment.appendChild(title);
    renderedBlockCount++;
  }
  if (typeof structuredAnswer.summary === 'string' && structuredAnswer.summary.trim()) {
    const summary = document.createElement('p');
    summary.classList.add('ai-structured-summary');
    appendInlineMarkdown(summary, structuredAnswer.summary);
    fragment.appendChild(summary);
    renderedBlockCount++;
  }

  structuredAnswer.blocks.forEach(block => {
    if (!block || typeof block !== 'object') return;
    if (excludedBlockTypes.includes(block.type)) return;

    let blockElement;
    if (
      block.type === 'heading' &&
      [1, 2, 3].includes(block.level) &&
      typeof block.text === 'string'
    ) {
      blockElement = document.createElement(`h${block.level}`);
      appendInlineMarkdown(blockElement, block.text);
    } else if (
      block.type === 'paragraph' &&
      ['small', 'normal', 'large'].includes(block.size) &&
      typeof block.text === 'string'
    ) {
      blockElement = document.createElement('p');
      blockElement.classList.add(`ai-structured-paragraph--${block.size}`);
      appendInlineMarkdown(blockElement, block.text);
    } else if (
      block.type === 'list' &&
      typeof block.ordered === 'boolean' &&
      Array.isArray(block.items) &&
      block.items.every(item => typeof item === 'string')
    ) {
      blockElement = document.createElement(block.ordered ? 'ol' : 'ul');
      blockElement.classList.add(
        'ai-structured-list',
        block.ordered ? 'ai-structured-list--ordered' : 'ai-structured-list--unordered'
      );
      block.items.forEach(item => {
        const listItem = document.createElement('li');
        appendInlineMarkdown(listItem, item);
        blockElement.appendChild(listItem);
      });
    } else if (
      block.type === 'table' &&
      Array.isArray(block.columns) &&
      block.columns.every(column => typeof column === 'string') &&
      Array.isArray(block.rows) &&
      block.rows.every(
        row =>
          Array.isArray(row) &&
          row.length === block.columns.length &&
          row.every(cell => typeof cell === 'string')
      )
    ) {
      blockElement = document.createElement('table');
      const tableHead = document.createElement('thead');
      const headerRow = document.createElement('tr');
      block.columns.forEach(column => {
        const header = document.createElement('th');
        header.scope = 'col';
        appendInlineMarkdown(header, column);
        headerRow.appendChild(header);
      });
      tableHead.appendChild(headerRow);
      blockElement.appendChild(tableHead);

      const tableBody = document.createElement('tbody');
      block.rows.forEach(row => {
        const tableRow = document.createElement('tr');
        row.forEach(cell => {
          const tableCell = document.createElement('td');
          appendInlineMarkdown(tableCell, cell);
          tableRow.appendChild(tableCell);
        });
        tableBody.appendChild(tableRow);
      });
      blockElement.appendChild(tableBody);
      blockElement.classList.add('ai-structured-table');
    } else if (
      block.type === 'callout' &&
      ['info', 'success', 'warning'].includes(block.tone) &&
      typeof block.text === 'string'
    ) {
      blockElement = document.createElement('div');
      blockElement.classList.add('ai-structured-callout', `ai-tone--${block.tone}`);
      appendInlineMarkdown(blockElement, block.text);
    } else if (
      block.type === 'container' &&
      ['neutral', 'info', 'success', 'warning'].includes(block.tone) &&
      typeof block.title === 'string' &&
      typeof block.text === 'string'
    ) {
      blockElement = document.createElement('section');
      blockElement.classList.add('ai-structured-container', `ai-tone--${block.tone}`);
      const title = document.createElement('h3');
      const text = document.createElement('p');
      appendInlineMarkdown(title, block.title);
      appendInlineMarkdown(text, block.text);
      blockElement.append(title, text);
    } else if (
      block.type === 'metric' &&
      typeof block.label === 'string' &&
      typeof block.value === 'number' &&
      Number.isFinite(block.value) &&
      typeof block.unit === 'string' &&
      ['exact', 'approximate'].includes(block.qualifier) &&
      ['neutral', 'info', 'success', 'warning'].includes(block.tone) &&
      typeof block.detail === 'string'
    ) {
      blockElement = document.createElement('section');
      blockElement.classList.add('ai-structured-metric', `ai-tone--${block.tone}`);
      const label = document.createElement('div');
      const value = document.createElement('div');
      const number = document.createElement('strong');
      const unit = document.createElement('span');
      const detail = document.createElement('p');
      label.classList.add('ai-structured-metric__label');
      value.classList.add('ai-structured-metric__value');
      appendInlineMarkdown(label, block.label);
      if (block.qualifier === 'approximate') {
        const qualifier = document.createElement('span');
        qualifier.classList.add('ai-structured-metric__qualifier');
        qualifier.textContent = '≈ ';
        value.appendChild(qualifier);
      }
      number.textContent = new Intl.NumberFormat('el-GR', {
        maximumFractionDigits: 2
      }).format(block.value);
      unit.textContent = block.unit;
      value.append(number, document.createTextNode(' '), unit);
      appendInlineMarkdown(detail, block.detail);
      blockElement.append(label, value, detail);
    } else if (
      block.type === 'comparison' &&
      typeof block.title === 'string' &&
      Array.isArray(block.items) &&
      block.items.every(
        item =>
          item &&
          typeof item.label === 'string' &&
          typeof item.value === 'string' &&
          typeof item.detail === 'string' &&
          ['neutral', 'info', 'success', 'warning'].includes(item.tone)
      )
    ) {
      blockElement = document.createElement('section');
      blockElement.classList.add('ai-structured-comparison');
      const title = document.createElement('h3');
      const items = document.createElement('div');
      items.classList.add('ai-structured-comparison__items');
      appendInlineMarkdown(title, block.title);
      block.items.forEach(item => {
        const itemElement = document.createElement('article');
        const label = document.createElement('h4');
        const value = document.createElement('strong');
        const detail = document.createElement('p');
        itemElement.classList.add('ai-structured-comparison__item', `ai-tone--${item.tone}`);
        appendInlineMarkdown(label, item.label);
        appendInlineMarkdown(value, item.value);
        appendInlineMarkdown(detail, item.detail);
        itemElement.append(label, value, detail);
        items.appendChild(itemElement);
      });
      blockElement.append(title, items);
    } else if (
      block.type === 'steps' &&
      typeof block.title === 'string' &&
      Array.isArray(block.items) &&
      block.items.every(
        item => item && typeof item.title === 'string' && typeof item.description === 'string'
      )
    ) {
      blockElement = document.createElement('section');
      blockElement.classList.add('ai-structured-steps');
      const title = document.createElement('h3');
      const list = document.createElement('ol');
      appendInlineMarkdown(title, block.title);
      block.items.forEach(item => {
        const listItem = document.createElement('li');
        const itemTitle = document.createElement('strong');
        const description = document.createElement('p');
        appendInlineMarkdown(itemTitle, item.title);
        appendInlineMarkdown(description, item.description);
        listItem.append(itemTitle, description);
        list.appendChild(listItem);
      });
      blockElement.append(title, list);
    } else if (
      block.type === 'accordion' &&
      typeof block.title === 'string' &&
      typeof block.text === 'string' &&
      typeof block.expandedByDefault === 'boolean'
    ) {
      blockElement = document.createElement('details');
      blockElement.classList.add('ai-structured-accordion');
      blockElement.open = block.expandedByDefault;
      const title = document.createElement('summary');
      const text = document.createElement('div');
      text.classList.add('ai-structured-accordion__text');
      appendInlineMarkdown(title, block.title);
      appendInlineMarkdown(text, block.text);
      blockElement.append(title, text);
    } else if (block.type === 'chart' && isValidChartBlock(block)) {
      blockElement = renderChartBlock(block);
    } else if (block.type === 'partner_card') {
      blockElement = renderPartnerCard(block);
    } else if (
      block.type === 'image' &&
      typeof block.url === 'string' &&
      typeof block.alt === 'string' &&
      typeof block.caption === 'string'
    ) {
      blockElement = renderStructuredImage(block);
    } else if (
      block.type === 'action' &&
      typeof block.label === 'string' &&
      getStructuredActionHref(block.action)
    ) {
      blockElement = createStructuredActionLink(block.label, getStructuredActionHref(block.action));
    } else if (
      block.type === 'link_action' &&
      typeof block.label === 'string' &&
      getLinkActionHref(block.url)
    ) {
      blockElement = createStructuredActionLink(block.label, getLinkActionHref(block.url), true);
    }

    if (blockElement) {
      fragment.appendChild(blockElement);
      renderedBlockCount++;
    }
  });

  renderSuggestedQuestions(structuredAnswer.suggestedQuestions, element);

  if (!renderedBlockCount) return false;
  element.replaceChildren(fragment);
  return true;
}

function getAiUserSelections() {
  let aiUserSelections = {
    hasResult: hasResult(),
    fuelPrices: userSelections.fuelPrices.prices,
    location: userSelections.location?.place || userSelections.location?.numPlaces.place
  };
  if (hasResult()) {
    console.log('userSelections.calculator', userSelections.calculator);
    aiUserSelections = {
      ...aiUserSelections,
      make: userSelections.vehicle.identification.vehicleValues.make,
      year: userSelections.vehicle.identification.vehicleValues.year,
      model: userSelections.vehicle.identification.vehicleValues.model,
      description: userSelections.vehicle.identification.vehicleValues.description,
      consumption: userSelections.vehicle.identification.foundVehicleObj.consumption,
      cylinders: userSelections.vehicle.identification.foundVehicleObj.cylinders,
      hp: userSelections.vehicle.identification.foundVehicleObj.hp,

      isDirectInjection: userSelections.vehicle.identification.fetchedData.fetchedModelObj.isDirect,
      isMonopointInjection:
        userSelections.vehicle.identification.fetchedData.fetchedModelObj.isMonou,

      hasEmulator: userSelections.vehicle.suggestions.emulators.hasEmulators,
      isEmulatorMandatory: userSelections.vehicle.suggestions.emulators.isMandatory,
      emulatorText: userSelections.vehicle.suggestions.emulators.emulatorText,
      emulatorPrice: userSelections.vehicle.suggestions.emulators.emulatorPrice,

      systemName: userSelections.easyPay.system.name,
      systemPriceNoVAT: userSelections.easyPay.system.priceNoVAT,
      systemPriceWithVAT: userSelections.easyPay.system.priceWithVAT,

      bestOffer: userSelections.vehicle.suggestions.systems[0],
      secondaryOffer:
        userSelections.vehicle.suggestions.systems.length == 2
          ? userSelections.vehicle.suggestions.systems[1]
          : null,

      isPremiumOffer: isPremiumOffer(),
      yearlyKm: userSelections.calculator.kmPerYearValue,
      selectedConsumption: userSelections.calculator.trueConsumption,

      easyPayMethod: userSelections.easyPay.method,
      easyPayNoCreditSettings: userSelections.easyPay.noCreditSettings,
      easyPayCreditSettings: userSelections.easyPay.creditSettings
    };
  } else {
    aiUserSelections.notConvertible = userSelections.vehicle?.suggestions?.containerId;
    aiUserSelections.isMasterDirect = userSelections.vehicle?.suggestions?.containerId;
  }
  return aiUserSelections;
}

async function submitAiQuestion(question) {
  showAiQuestion(question);
  focusAiQuestionInput();
  const loading = await showAiLoading();
  const response = await askAiQuestion(question);
  showAiAnswer(response.answer, loading, response.structuredAnswer);
}

async function askAiQuestion(question) {
  if (!enableAi) return;

  const questionDate = new Date().toISOString();

  try {
    const res = await fetch(urlAi, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        conversationId: aiConversationId,
        userQuestion: question,
        chatHistory: aiChatHistory,
        userSelections: getAiUserSelections()
      })
    });
    if (res.status === 429) {
      return {
        answer: 'Έχετε φτάσει το όριο επικοινωνίας με το AI. Παρακαλώ δοκιμάστε ξανά αργότερα.'
      };
    }
    if (!res.ok) {
      throw new Error(`AI request failed: ${res.status}`);
    }

    const data = await res.json();
    if (typeof data.answer !== 'string') {
      throw new Error('AI response does not contain a valid answer');
    }

    aiChatHistory.push(
      { role: 'user', content: question, date: questionDate },
      {
        role: 'assistant',
        content: data.answer,
        aiStructuredAnswer: data.structuredAnswer || null,
        date: data.timestamp
      }
    );
    console.log('chatHistory', aiChatHistory);
    return { answer: data.answer, structuredAnswer: data.structuredAnswer };
  } catch (e) {
    console.error('Error on Ai Fetch:', e);
    return {
      answer: 'Σφάλμα κατά την επικοινωνία με το AI. Παρακαλώ δοκιμάστε ξανά αργότερα.'
    };
  }
}

function showAiQuestion(question) {
  document.querySelector('.ready-questions-container').style.display = 'none'; // clear
  document.querySelector('#aiWelcomePar').style.display = 'none'; // clear

  const chatContainer = document.querySelector('#chatContainer');
  chatContainer.style.display = 'block';

  const aiChatRowEl = document.createElement('div');
  const aiQuestionEl = document.createElement('div');
  const aiQuestionTxt = document.createElement('div');

  aiChatRowEl.classList.add('ai-chat-row');
  aiQuestionEl.classList.add('ai-question');
  aiQuestionTxt.classList.add('ai-question-txt');

  chatContainer.appendChild(aiChatRowEl);
  aiChatRowEl.appendChild(aiQuestionEl);
  aiQuestionEl.appendChild(aiQuestionTxt);
  aiQuestionTxt.textContent = question;

  const chatBody = document.querySelector('.ai-chat-body');
  // chatBody.style.paddingBottom = '5vh';
  chatBody.scrollTo({ top: chatBody.scrollHeight, behavior: 'smooth' });
}

function createAiAnswerBubble() {
  const chatContainer = document.querySelector('#chatContainer');

  const aiChatRowEl = document.createElement('div');
  const aiAnswerEl = document.createElement('div');
  const aiAnswerTxt = document.createElement('div');

  aiChatRowEl.classList.add('ai-chat-row');
  aiAnswerEl.classList.add('ai-answer');
  aiAnswerTxt.classList.add('ai-answer-txt');

  chatContainer.appendChild(aiChatRowEl);
  aiChatRowEl.appendChild(aiAnswerEl);
  aiAnswerEl.appendChild(aiAnswerTxt);
  return aiAnswerTxt;
}

function startAiLoading(aiAnswerTxt) {
  const messages = [
    'Σκέφτομαι την καλύτερη απάντηση για εσάς',
    'Εξετάζω τις επιλογές σας στο site',
    'Αναζητώ στη βάση δεδομένων της Lovato Hellas',
    'Συμβουλεύομαι τα δεδομένα σας',
    'Συντάσσω μια χρήσιμη απάντηση'
  ];
  const messageEl = document.createElement('span');
  const dotsEl = document.createElement('span');
  let messageIndex = 0;
  let transitionTimeout;

  aiAnswerTxt.replaceChildren();
  aiAnswerTxt.classList.add('is-loading');
  aiAnswerTxt.setAttribute('role', 'status');
  aiAnswerTxt.setAttribute('aria-live', 'polite');
  messageEl.classList.add('ai-loading-message');
  dotsEl.classList.add('ai-loading-dots');
  dotsEl.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 3; i++) {
    dotsEl.appendChild(document.createElement('span'));
  }
  messageEl.textContent = messages[messageIndex];
  aiAnswerTxt.append(messageEl, dotsEl);

  const intervalId = setInterval(() => {
    messageEl.classList.add('is-changing');
    transitionTimeout = setTimeout(() => {
      messageIndex = (messageIndex + 1) % messages.length;
      messageEl.textContent = messages[messageIndex];
      messageEl.classList.remove('is-changing');
    }, 180);
  }, 2000);

  const chatBody = document.querySelector('.ai-chat-body');
  if (chatBody) {
    chatBody.scrollTo({ top: chatBody.scrollHeight, behavior: 'smooth' });
  }
  return {
    element: aiAnswerTxt,
    stop() {
      clearInterval(intervalId);
      clearTimeout(transitionTimeout);
    }
  };
}

async function showAiLoading(targetElement) {
  await new Promise(resolve => setTimeout(resolve, 500));
  return startAiLoading(targetElement || createAiAnswerBubble());
}

function showAiAnswer(answer, loading, structuredAnswer, options = {}) {
  loading.stop();
  const aiAnswerTxt = loading.element;
  aiAnswerTxt.classList.remove('is-loading');
  aiAnswerTxt.removeAttribute('role');
  aiAnswerTxt.removeAttribute('aria-live');
  const hasStructuredAnswer = renderStructuredAnswer(structuredAnswer, aiAnswerTxt, options);
  if (!hasStructuredAnswer) {
    if (aiAnswerTxt.closest('#chatContainer')) clearSuggestedQuestions();
    renderMarkdownResponse(answer, aiAnswerTxt, options);
  }
  if (options.appendStep1ChatButton) {
    const chatButton = document.createElement('button');
    chatButton.type = 'button';
    chatButton.classList.add('ai-step1-chat-prompt');
    chatButton.setAttribute('aria-label', 'Άνοιγμα συνομιλίας για επιπλέον ερώτηση');
    chatButton.setAttribute('aria-controls', 'aiSidebar');
    const promptText = document.createElement('span');
    promptText.classList.add('ai-step1-chat-prompt__text');
    promptText.textContent = 'Έχεις άλλη απορία; Ρώτησέ με εδώ...';
    const promptIcon = document.createElement('span');
    promptIcon.classList.add('ai-step1-chat-prompt__icon');
    promptIcon.setAttribute('aria-hidden', 'true');
    promptIcon.textContent = '→';
    chatButton.append(promptText, promptIcon);
    chatButton.addEventListener('click', () => {
      focusAiQuestionInput();
      const chatBody = document.querySelector('.ai-chat-body');
      if (chatBody) {
        requestAnimationFrame(() => {
          chatBody.scrollTo({ top: chatBody.scrollHeight, behavior: 'smooth' });
        });
      }
    });
    aiAnswerTxt.appendChild(chatButton);
  }
  const revealPromise = revealAiAnswerBlocks(aiAnswerTxt);
  if (typeof options.onRevealComplete === 'function') {
    revealPromise.then(options.onRevealComplete);
  }
  scrollAiChatToLatestAnswer(aiAnswerTxt);
}

document.querySelector('#aiSubmitBtn').addEventListener('click', async e => {
  e.preventDefault();
  const aiConversationDiv = document.querySelector('#aiConversationDiv');
  const aiUserQuestionEl = document.querySelector('#aiUserQuestion');
  const aiAnswerEl = document.querySelector('#aiAnswerText');

  const aiInput = document.querySelector('#aiInput').value.trim();
  document.querySelector('#aiInput').value = '';
  aiConversationDiv.style.display = 'flex';
  aiUserQuestionEl.textContent = aiInput;
  // console.log('aiInput', aiInput);

  const loading = await showAiLoading(aiAnswerEl);
  try {
    const res = await fetch(urlAi, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        conversationId: aiConversationId,
        userQuestion: aiInput,
        userSelections: getAiUserSelections()
      })
    });
    if (res.status === 429) {
      showAiAnswer(
        'Έχετε φτάσει το όριο επικοινωνίας με το AI. Παρακαλώ δοκιμάστε ξανά αργότερα.',
        loading
      );
      return;
    }
    if (!res.ok) {
      throw new Error(`AI request failed: ${res.status}`);
    }

    const data = await res.json();
    if (typeof data.answer !== 'string') {
      throw new Error('AI response does not contain a valid answer');
    }
    showAiAnswer(data.answer, loading, data.structuredAnswer);
  } catch (e) {
    loading.stop();
    aiAnswerEl.classList.remove('is-loading');
    aiAnswerEl.removeAttribute('role');
    aiAnswerEl.removeAttribute('aria-live');
    aiAnswerEl.textContent =
      'Σφάλμα κατά την επικοινωνία με το AI. Παρακαλώ δοκιμάστε ξανά αργότερα.';
    console.error('Error on Ai Fetch:', e);
  }
});

/* archive ai */
async function askAiOnStep1(aiInput, onComplete) {
  if (!enableAi) return;
  const finishAfterAnswer = () => {
    if (typeof onComplete !== 'function') return;
    const callback = onComplete;
    onComplete = null;
    callback();
  };
  const aiAnswerEl = document.querySelector('#car_step1_ai');
  const loading = await showAiLoading(aiAnswerEl);

  try {
    const res = await fetch(urlAi, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        conversationId: aiConversationId,
        userQuestion: aiInput,
        userSelections: getAiUserSelections()
      })
    });
    if (res.status === 429) {
      showAiAnswer(
        'Έχετε φτάσει το όριο επικοινωνίας με το AI. Παρακαλώ δοκιμάστε ξανά αργότερα.',
        loading,
        undefined,
        { onRevealComplete: finishAfterAnswer }
      );
      return;
    }
    if (!res.ok) {
      throw new Error(`AI request failed: ${res.status}`);
    }

    const data = await res.json();
    if (typeof data.answer !== 'string') {
      throw new Error('AI response does not contain a valid answer');
    }
    showAiAnswer(data.answer, loading, data.structuredAnswer, {
      excludedBlockTypes: ['image', 'action', 'link_action'],
      excludeImages: true,
      appendStep1ChatButton: true,
      onRevealComplete: finishAfterAnswer
    });
  } catch (e) {
    loading.stop();
    aiAnswerEl.classList.remove('is-loading');
    aiAnswerEl.removeAttribute('role');
    aiAnswerEl.removeAttribute('aria-live');
    aiAnswerEl.textContent =
      'Σφάλμα κατά την επικοινωνία με το AI. Παρακαλώ δοκιμάστε ξανά αργότερα.';
    finishAfterAnswer();
    console.error('Error on Ai Fetch:', e);
  }
}
