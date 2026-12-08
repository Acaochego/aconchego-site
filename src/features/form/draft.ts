import type { DogDraft, RegistrationDraft } from '../../domain/types';

let counter = 0;
/** Id local estável do cão no formulário (não vai para o servidor). */
export function newLocalId(): string {
  counter += 1;
  return `dog-${Date.now().toString(36)}-${counter}`;
}

export function emptyDog(): DogDraft {
  return {
    localId: newLocalId(), name: '', breed: '', birthDate: '', sex: null, isNeutered: null, size: null,
    energyLevel: null, sociabilityDogs: '', sociabilityPeople: '', incidentHistory: '', previouslyBoarded: null,
    boardingExperience: '', sleepingSpot: '', separationAnxiety: null, usesRepellentCollar: null, fleaTickProduct: '',
    fleaTickLastDose: '', fleaTickNoDate: false, lastDeworming: '', dewormingNoDate: false, healthConditions: '', continuousMedication: '', veterinarianName: '',
    veterinarianPhone: '', dietType: null, dietBrand: '', dietMealsPerDay: '', dietPortionPerMeal: '', dietRestrictions: '',
    dietAllowsTreats: null, photos: [],
  };
}

export function emptyDraft(): RegistrationDraft {
  return {
    tutor: { name: '', phone: '', cpf: '', address: '', emergencyName: '', emergencyPhone: '' },
    dogs: [],
    consentAccepted: false,
  };
}
