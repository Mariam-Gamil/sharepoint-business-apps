declare interface IMiniGamesWebPartStrings {
  PropertyPaneDescription: string;
  GeneralGroupName: string;
  GameFieldLabel: string;
  GameWordScramble: string;
  GameTowerStack: string;
  GameAcronymMatch: string;
  ListTitleFieldLabel: string;
  ListTitleFieldDescription: string;
  WordScrambleGroupName: string;
  WordsFieldLabel: string;
  WordsFieldDescription: string;
  WordsInvalidMessage: string;
  WordsPerRoundFieldLabel: string;
  WordsPerRoundInvalidMessage: string;
  TowerStackGroupName: string;
  DifficultyFieldLabel: string;
  DifficultyEasy: string;
  DifficultyNormal: string;
  DifficultyHard: string;
  AcronymMatchGroupName: string;
  PairsFieldLabel: string;
  PairsFieldDescription: string;
  PairsInvalidMessage: string;
  PairCountFieldLabel: string;
  PairCountInvalidMessage: string;

  TotalPointsLabel: string;
  TodayPointsLabel: string;
  LoadingPoints: string;
  CanEarnToday: string;
  AlreadyEarnedToday: string;
  PointsNotLoaded: string;
  Saving: string;
  EarnedPoints: string;
  EarnedOnePoint: string;
  EarnedZeroPoints: string;
  PracticeAlreadyAwarded: string;
  PracticeRaceLost: string;
  NotSaved: string;
  NotSavedTryLater: string;
  PlayAgain: string;

  WordScrambleInstructions: string;
  WordProgress: string;
  ScrambledWordLabel: string;
  AnswerLabel: string;
  Check: string;
  Skip: string;
  Correct: string;
  Incorrect: string;
  Skipped: string;
  WordScrambleFinished: string;

  TowerInstructions: string;
  TowerAreaLabel: string;
  Start: string;
  Drop: string;
  TowerHeight: string;
  MiniGamesTitle: string;
  ResultWordsCaption: string;
  ResultBlocksCaption: string;
  ResultMovesCaption: string;
  PerfectBadge: string;
  PointsGained: string;
  TowerGameOver: string;
  TowerPerfect: string;
  TowerCanvasLabel: string;
  TowerLoading: string;
  TowerNoWebGL: string;
  TowerLoadFailed: string;

  AcronymInstructions: string;
  CardFaceDown: string;
  CardFaceUp: string;
  CardMatched: string;
  Moves: string;
  PairsFound: string;
  Match: string;
  NoMatch: string;
  AcronymFinished: string;
}

declare module 'MiniGamesWebPartStrings' {
  const strings: IMiniGamesWebPartStrings;
  export = strings;
}
