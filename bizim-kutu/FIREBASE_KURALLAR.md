# Bizim Kutu 2.0 — Firebase kuralları (tek seferde)

Kural sürümü: `f1aec58005` · Bu belge `tools/make-rules-doc.py` ile depodaki test edilmiş kural
dosyalarından otomatik üretilir. Aşağıdaki üç bölümü sırayla Firebase Console'a yapıştırman yeterli.
Önceki adımların kurallarının hepsi bunların içinde; eski kuralları silip **tamamen bunlarla değiştir**.

> Bu belgede PIN, parola ya da gizli anahtar YOKTUR. PIN'ler yalnızca Console'daki
> `secrets/pins` kayıtlarında durur (README'deki gibi). Ücretli plan (Blaze) GEREKMEZ.

## 1) Realtime Database kuralları

Firebase Console → **Realtime Database** → **Kurallar (Rules)** sekmesi → hepsini sil → aşağıdakini yapıştır → **Yayınla (Publish)**.

```json
{
  "rules": {
    ".read": false,
    ".write": false,
    "presence": {
      ".read": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val())",
      "$uid": {
        ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && (auth != null && root.child('pinTry').child(auth.uid).child('person').val() === $uid && ($uid === 'pt0Kmbc9rqdJekFyvA1wLItUnxw1' || $uid === 'cf6RqCRF6dPEWtSR1L9Dm2Uv4Ap1'))",
        "connections": {
          "$cid": {
            ".validate": "newData.isBoolean() || newData.hasChildren(['state', 'at'])",
            "state": {
              ".validate": "newData.val() === 'active' || newData.val() === 'away'"
            },
            "act": {
              ".validate": "newData.isString() && (newData.val() === '' || newData.val().matches(/^(chat|game|youtube|movie)$/))"
            },
            "at": {
              ".validate": "newData.val() === now"
            },
            "$other": {
              ".validate": false
            }
          }
        },
        "lastSeen": {
          ".validate": "newData.isNumber() && newData.val() <= now + 60000"
        },
        "dnd": {
          ".validate": "newData.val() === true"
        },
        "hide": {
          ".validate": "newData.val() === true"
        },
        "$other": {
          ".validate": false
        }
      }
    },
    "typing": {
      ".read": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val())",
      "$uid": {
        ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && (auth != null && root.child('pinTry').child(auth.uid).child('person').val() === $uid && ($uid === 'pt0Kmbc9rqdJekFyvA1wLItUnxw1' || $uid === 'cf6RqCRF6dPEWtSR1L9Dm2Uv4Ap1'))",
        ".validate": "newData.hasChildren(['typing', 'ts'])",
        "typing": {
          ".validate": "newData.isBoolean()"
        },
        "ts": {
          ".validate": "newData.isNumber() && newData.val() <= now + 60000"
        },
        "$other": {
          ".validate": false
        }
      }
    },
    "chat": {
      ".read": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val())",
      "messages": {
        ".indexOn": [
          "ts"
        ],
        "$mid": {
          ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && ((!data.exists() && newData.child('uid').val() === root.child('pinTry').child(auth.uid).child('person').val()) || (data.exists() && newData.exists() && data.child('uid').val() === root.child('pinTry').child(auth.uid).child('person').val()))",
          ".validate": "newData.hasChildren(['uid', 'text', 'ts']) && (data.child('deleted').val() !== true || (newData.child('deleted').val() === true && newData.child('text').val() === ''))",
          "uid": {
            ".validate": "newData.val() === root.child('pinTry').child(auth.uid).child('person').val() && (!data.exists() || data.val() === newData.val())"
          },
          "text": {
            ".validate": "newData.isString() && newData.val().length <= 2000 && (newData.val().length > 0 || newData.parent().child('deleted').val() === true) && (!data.exists() || data.val() === newData.val() || newData.parent().child('deleted').val() === true || (newData.parent().child('editedAt').val() === now && data.parent().child('deleted').val() !== true))"
          },
          "ts": {
            ".validate": "(!data.exists() && newData.val() === now) || (data.exists() && newData.val() === data.val())"
          },
          "deleted": {
            ".validate": "newData.val() === true"
          },
          "editedAt": {
            ".validate": "newData.isNumber() && (newData.val() === now || newData.val() === data.val())"
          },
          "replyTo": {
            ".validate": "newData.hasChildren(['id', 'uid', 'text'])",
            "id": {
              ".validate": "newData.isString() && newData.val().length <= 40 && (!data.exists() || data.val() === newData.val())"
            },
            "uid": {
              ".validate": "(newData.val() === 'pt0Kmbc9rqdJekFyvA1wLItUnxw1' || newData.val() === 'cf6RqCRF6dPEWtSR1L9Dm2Uv4Ap1') && (!data.exists() || data.val() === newData.val())"
            },
            "text": {
              ".validate": "newData.isString() && newData.val().length <= 140 && (!data.exists() || data.val() === newData.val())"
            },
            "$other": {
              ".validate": false
            }
          },
          "reactions": {
            "$p": {
              ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && $p === root.child('pinTry').child(auth.uid).child('person').val() && root.child('chat').child('messages').child($mid).child('ts').exists() && root.child('chat').child('messages').child($mid).child('deleted').val() !== true",
              ".validate": "$p === root.child('pinTry').child(auth.uid).child('person').val() && newData.isString() && newData.val().length >= 1 && newData.val().length <= 16"
            }
          },
          "$other": {
            ".validate": false
          }
        }
      },
      "readReceipts": {
        "$uid": {
          ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && (auth != null && root.child('pinTry').child(auth.uid).child('person').val() === $uid && ($uid === 'pt0Kmbc9rqdJekFyvA1wLItUnxw1' || $uid === 'cf6RqCRF6dPEWtSR1L9Dm2Uv4Ap1'))",
          "readAt": {
            ".validate": "newData.isNumber() && newData.val() <= now + 60000 && (!data.exists() || newData.val() >= data.val())"
          },
          "deliveredAt": {
            ".validate": "newData.isNumber() && newData.val() <= now + 60000 && (!data.exists() || newData.val() >= data.val())"
          },
          "$other": {
            ".validate": false
          }
        }
      },
      "pinned": {
        ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val())",
        ".validate": "newData.hasChildren(['id', 'by', 'at']) && root.child('chat').child('messages').child(newData.child('id').val()).child('ts').exists()",
        "id": {
          ".validate": "newData.isString() && newData.val().length <= 40"
        },
        "by": {
          ".validate": "newData.val() === root.child('pinTry').child(auth.uid).child('person').val()"
        },
        "at": {
          ".validate": "newData.val() === now"
        },
        "$other": {
          ".validate": false
        }
      }
    },
    "games": {
      "invitations": {
        ".read": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val())",
        ".indexOn": [
          "createdAt"
        ],
        "$iid": {
          ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && ((!data.exists() && newData.child('from').val() === root.child('pinTry').child(auth.uid).child('person').val()) || (data.exists() && !newData.exists() && data.child('from').val() === root.child('pinTry').child(auth.uid).child('person').val()) || (data.exists() && newData.exists() && (data.child('to').val() === root.child('pinTry').child(auth.uid).child('person').val() || data.child('from').val() === root.child('pinTry').child(auth.uid).child('person').val())))",
          ".validate": "newData.hasChildren(['from', 'to', 'game', 'status', 'createdAt'])",
          "from": {
            ".validate": "(!data.exists() && newData.val() === root.child('pinTry').child(auth.uid).child('person').val()) || data.val() === newData.val()"
          },
          "to": {
            ".validate": "(newData.val() === 'pt0Kmbc9rqdJekFyvA1wLItUnxw1' || newData.val() === 'cf6RqCRF6dPEWtSR1L9Dm2Uv4Ap1') && newData.val() !== newData.parent().child('from').val() && (!data.exists() || data.val() === newData.val())"
          },
          "game": {
            ".validate": "newData.isString() && newData.val().matches(/^(xox|know-me|truth-dare|emoji|memory|story|questions|who-more|guess-me|would-you|word-chain|battleship|connect4|draw-guess|secret-answer|couple-quiz)$/) && (!data.exists() || data.val() === newData.val())"
          },
          "status": {
            ".validate": "(!data.exists() && newData.val() === 'pending') || (data.exists() && newData.val() === data.val()) || (data.val() === 'pending' && ((((newData.val() === 'accepted' && now - data.parent().child('createdAt').val() < 150000) || newData.val() === 'declined') && newData.parent().child('to').val() === root.child('pinTry').child(auth.uid).child('person').val()) || (newData.val() === 'cancelled' && newData.parent().child('from').val() === root.child('pinTry').child(auth.uid).child('person').val())))"
          },
          "createdAt": {
            ".validate": "(!data.exists() && newData.val() === now) || (data.exists() && data.val() === newData.val())"
          },
          "respondedAt": {
            ".validate": "newData.isNumber() && (newData.val() === now || newData.val() === data.val())"
          },
          "$other": {
            ".validate": false
          }
        }
      },
      "sessions": {
        ".read": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val())",
        ".indexOn": [
          "createdAt"
        ],
        "$sid": {
          ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && ((data.exists() && data.child('players').child(root.child('pinTry').child(auth.uid).child('person').val()).val() === true) || (!data.exists() && newData.child('players').child(root.child('pinTry').child(auth.uid).child('person').val()).val() === true)) && (newData.exists() || data.child('status').val() !== 'active')",
          ".validate": "newData.hasChildren(['game', 'players', 'host', 'status', 'state', 'createdAt'])",
          "game": {
            ".validate": "newData.isString() && newData.val().matches(/^(xox|know-me|truth-dare|emoji|memory|story|questions|who-more|guess-me|would-you|word-chain|battleship|connect4|draw-guess|secret-answer|couple-quiz)$/) && (!data.exists() || data.val() === newData.val())"
          },
          "players": {
            ".validate": "newData.hasChildren(['pt0Kmbc9rqdJekFyvA1wLItUnxw1', 'cf6RqCRF6dPEWtSR1L9Dm2Uv4Ap1'])",
            "$p": {
              ".validate": "($p === 'pt0Kmbc9rqdJekFyvA1wLItUnxw1' || $p === 'cf6RqCRF6dPEWtSR1L9Dm2Uv4Ap1') && newData.val() === true"
            }
          },
          "host": {
            ".validate": "(newData.val() === 'pt0Kmbc9rqdJekFyvA1wLItUnxw1' || newData.val() === 'cf6RqCRF6dPEWtSR1L9Dm2Uv4Ap1') && (!data.exists() || data.val() === newData.val())"
          },
          "status": {
            ".validate": "newData.isString() && newData.val().matches(/^(active|finished|ended)$/)"
          },
          "round": {
            ".validate": "newData.isNumber() && newData.val() >= 1 && newData.val() <= 10000"
          },
          "createdAt": {
            ".validate": "(!data.exists() && newData.val() === now) || (data.exists() && data.val() === newData.val())"
          },
          "updatedAt": {
            ".validate": "newData.isNumber() && (newData.val() === now || newData.val() === data.val())"
          },
          "endedBy": {
            ".validate": "newData.val() === root.child('pinTry').child(auth.uid).child('person').val() || newData.val() === data.val()"
          },
          "result": {
            "$k": {
              ".validate": "(newData.isString() && newData.val().length <= 200) || newData.isNumber()"
            }
          },
          "rematch": {
            "$p": {
              ".validate": "($p === root.child('pinTry').child(auth.uid).child('person').val() && newData.val() === true) || newData.val() === data.val()"
            }
          },
          "here": {
            "$p": {
              ".validate": "newData.isBoolean() && ($p === root.child('pinTry').child(auth.uid).child('person').val() || newData.val() === data.val())"
            }
          },
          "state": {
            "board": {
              "$cell": {
                ".validate": "newData.parent().parent().parent().child('game').val() !== 'xox' || ($cell.matches(/^c[0-8]$/) && newData.isString() && (newData.val() === data.val() || (newData.val() === '-' && newData.parent().parent().child('moves').val() === 0) || ((!data.exists() || data.val() === '-') && data.parent().parent().child('turn').val() === root.child('pinTry').child(auth.uid).child('person').val() && newData.val() === data.parent().parent().child('marks').child(root.child('pinTry').child(auth.uid).child('person').val()).val() && newData.parent().parent().child('moves').val() === data.parent().parent().child('moves').val() + 1)))"
              }
            },
            "turn": {
              ".validate": "newData.parent().parent().child('players').child(newData.val()).val() === true && (newData.parent().parent().child('game').val() !== 'xox' || !data.exists() || newData.val() === data.val() || data.val() === root.child('pinTry').child(auth.uid).child('person').val() || newData.parent().child('moves').val() === 0)"
            },
            "moves": {
              ".validate": "newData.isNumber() && newData.val() >= 0 && (newData.parent().parent().child('game').val() !== 'xox' || !data.exists() || newData.val() === 0 || newData.val() === data.val() || newData.val() === data.val() + 1)"
            },
            "marks": {
              "$p": {
                ".validate": "(newData.val() === 'X' || newData.val() === 'O') && (!data.exists() || data.val() === newData.val())"
              }
            }
          },
          "react": {
            "$p": {
              ".validate": "$p === root.child('pinTry').child(auth.uid).child('person').val() && newData.hasChildren(['e', 'at']) && newData.child('e').isString() && newData.child('e').val().length >= 1 && newData.child('e').val().length <= 16 && newData.child('at').val() === now",
              "e": {
                ".validate": true
              },
              "at": {
                ".validate": true
              },
              "$other": {
                ".validate": false
              }
            }
          },
          "$other": {
            ".validate": false
          }
        }
      },
      "scores": {
        ".read": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val())",
        "$game": {
          "$key": {
            ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val())",
            ".validate": "$game.matches(/^(xox|know-me|truth-dare|emoji|memory|story|questions|who-more|guess-me|would-you|word-chain|battleship|connect4|draw-guess|secret-answer|couple-quiz)$/) && (($key === 'pt0Kmbc9rqdJekFyvA1wLItUnxw1' || $key === 'cf6RqCRF6dPEWtSR1L9Dm2Uv4Ap1') || $key === 'draw') && newData.isNumber() && ((!data.exists() && newData.val() === 1) || (data.exists() && newData.val() === data.val() + 1))"
          }
        }
      },
      "history": {
        ".read": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val())",
        ".indexOn": [
          "at"
        ],
        "$hid": {
          ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && !data.exists()",
          ".validate": "$hid.matches(/^[A-Za-z0-9_-]{1,40}_[0-9]{1,4}$/) && newData.hasChildren(['game','winner','at'])",
          "game": {
            ".validate": "newData.isString() && newData.val().matches(/^(xox|know-me|truth-dare|emoji|memory|story|questions|who-more|guess-me|would-you|word-chain|battleship|connect4|draw-guess|secret-answer|couple-quiz)$/)"
          },
          "winner": {
            ".validate": "newData.val() === 'pt0Kmbc9rqdJekFyvA1wLItUnxw1' || newData.val() === 'cf6RqCRF6dPEWtSR1L9Dm2Uv4Ap1' || newData.val() === 'draw' || newData.val() === 'none'"
          },
          "at": {
            ".validate": "newData.val() === now"
          },
          "$other": {
            ".validate": false
          }
        }
      },
      "sealed": {
        "$sid": {
          "$round": {
            "$p": {
              ".read": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && ($p === root.child('pinTry').child(auth.uid).child('person').val() || (root.child('games').child('sessions').child($sid).child('players').child(root.child('pinTry').child(auth.uid).child('person').val()).val() === true && data.parent().child(root.child('pinTry').child(auth.uid).child('person').val()).exists()))",
              ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && $p === root.child('pinTry').child(auth.uid).child('person').val() && ((!data.exists() && newData.exists() && root.child('games').child('sessions').child($sid).child('players').child(root.child('pinTry').child(auth.uid).child('person').val()).val() === true && root.child('games').child('sessions').child($sid).child('status').val() === 'active') || (data.exists() && !newData.exists() && root.child('games').child('sessions').child($sid).child('status').val() !== 'active'))",
              ".validate": "$round.matches(/^r[0-9]{1,4}q[0-9]{1,3}$/) && newData.isString() && newData.val().length >= 1 && newData.val().length <= 500"
            }
          },
          ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && !newData.exists() && (root.child('games').child('sessions').child($sid).child('players').child(root.child('pinTry').child(auth.uid).child('person').val()).val() === true || !root.child('games').child('sessions').child($sid).child('status').exists()) && root.child('games').child('sessions').child($sid).child('status').val() !== 'active'"
        }
      },
      "private": {
        "$sid": {
          "$p": {
            ".read": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && $p === root.child('pinTry').child(auth.uid).child('person').val()",
            ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && $p === root.child('pinTry').child(auth.uid).child('person').val() && (!newData.exists() || root.child('games').child('sessions').child($sid).child('players').child(root.child('pinTry').child(auth.uid).child('person').val()).val() === true)",
            ".validate": "newData.hasChildren(['v'])",
            "v": {
              ".validate": "newData.isString() && newData.val().length <= 2000"
            },
            "$other": {
              ".validate": false
            }
          }
        }
      },
      "draw": {
        "$sid": {
          ".read": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && root.child('games').child('sessions').child($sid).child('players').child(root.child('pinTry').child(auth.uid).child('person').val()).val() === true",
          ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && !newData.exists() && (root.child('games').child('sessions').child($sid).child('players').child(root.child('pinTry').child(auth.uid).child('person').val()).val() === true || root.child('games').child('sessions').child($sid).child('status').val() === null)",
          "$turn": {
            ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && !newData.exists() && root.child('games').child('sessions').child($sid).child('players').child(root.child('pinTry').child(auth.uid).child('person').val()).val() === true",
            "$k": {
              ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && !data.exists() && root.child('games').child('sessions').child($sid).child('players').child(root.child('pinTry').child(auth.uid).child('person').val()).val() === true && root.child('games').child('sessions').child($sid).child('status').val() === 'active' && root.child('games').child('sessions').child($sid).child('state').child('drawer').val() === root.child('pinTry').child(auth.uid).child('person').val() && $turn === 't' + root.child('games').child('sessions').child($sid).child('state').child('turnNo').val()",
              ".validate": "$turn.matches(/^t[0-9]{1,5}$/) && newData.hasChildren(['c', 'w', 'p'])",
              "c": {
                ".validate": "newData.isString() && newData.val().matches(/^#[0-9a-fA-F]{6}$/)"
              },
              "w": {
                ".validate": "newData.isNumber() && newData.val() >= 1 && newData.val() <= 40"
              },
              "p": {
                ".validate": "newData.isString() && newData.val().length >= 3 && newData.val().length <= 6000"
              },
              "$other": {
                ".validate": false
              }
            }
          }
        }
      }
    },
    "pinTry": {
      "$dev": {
        ".read": "auth != null && auth.uid === $dev",
        ".write": "auth != null && auth.uid === $dev && newData.exists()",
        ".validate": "newData.hasChildren(['pin', 'pinText', 'person', 'n']) && ((!data.exists() && newData.child('n').val() === 1) || (data.exists() && newData.child('n').val() === data.child('n').val() + 1)) && newData.child('n').val() <= 10",
        "pin": {
          ".validate": "newData.isNumber() && newData.val() >= 0 && newData.val() <= 9999"
        },
        "pinText": {
          ".validate": "newData.isString() && newData.val().matches(/^[0-9]{4}$/)"
        },
        "person": {
          ".validate": "newData.val() === 'pt0Kmbc9rqdJekFyvA1wLItUnxw1' || newData.val() === 'cf6RqCRF6dPEWtSR1L9Dm2Uv4Ap1'"
        },
        "n": {
          ".validate": "newData.isNumber()"
        },
        "$other": {
          ".validate": false
        }
      }
    },
    "secrets": {
      ".read": false,
      ".write": false
    },
    "watch": {
      ".read": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val())",
      "room": {
        ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val())",
        ".validate": "newData.hasChildren(['videoId', 'state', 'pos', 'at', 'by', 'cid'])",
        "videoId": {
          ".validate": "newData.isString() && newData.val().matches(/^[A-Za-z0-9_-]{11}$/)"
        },
        "state": {
          ".validate": "newData.isString() && newData.val().matches(/^(playing|paused)$/)"
        },
        "pos": {
          ".validate": "newData.isNumber() && newData.val() >= 0 && newData.val() <= 86400"
        },
        "at": {
          ".validate": "newData.isNumber() && (newData.val() === now || newData.val() === data.val())"
        },
        "by": {
          ".validate": "newData.val() === root.child('pinTry').child(auth.uid).child('person').val() || newData.val() === data.val()"
        },
        "cid": {
          ".validate": "newData.isString() && newData.val().length <= 32"
        },
        "$other": {
          ".validate": false
        }
      },
      "here": {
        "$p": {
          ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && root.child('pinTry').child(auth.uid).child('person').val() === $p",
          ".validate": "newData.isBoolean()"
        }
      },
      "history": {
        ".indexOn": [
          "at"
        ],
        "$vid": {
          ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val())",
          ".validate": "$vid.matches(/^[A-Za-z0-9_-]{11}$/) && newData.hasChildren(['videoId', 'by', 'at'])",
          "videoId": {
            ".validate": "newData.val() === $vid"
          },
          "title": {
            ".validate": "newData.isString() && newData.val().length <= 200"
          },
          "by": {
            ".validate": "newData.val() === root.child('pinTry').child(auth.uid).child('person').val() || newData.val() === data.val()"
          },
          "at": {
            ".validate": "newData.isNumber() && (newData.val() === now || newData.val() === data.val())"
          },
          "$other": {
            ".validate": false
          }
        }
      },
      "chat": {
        ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && !newData.exists()",
        "$mid": {
          ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && ((!data.exists() && newData.child('by').val() === root.child('pinTry').child(auth.uid).child('person').val()) || !newData.exists())",
          ".validate": "newData.hasChildren(['by', 'at']) && (newData.hasChild('text') || newData.hasChild('emoji'))",
          "by": {
            ".validate": "newData.val() === root.child('pinTry').child(auth.uid).child('person').val()"
          },
          "at": {
            ".validate": "newData.isNumber() && newData.val() === now"
          },
          "text": {
            ".validate": "newData.isString() && newData.val().length >= 1 && newData.val().length <= 500"
          },
          "emoji": {
            ".validate": "newData.isString() && newData.val().length >= 1 && newData.val().length <= 8"
          },
          "$other": {
            ".validate": false
          }
        }
      }
    },
    "stats": {
      ".read": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val())",
      "time": {
        "$p": {
          ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && root.child('pinTry').child(auth.uid).child('person').val() === $p",
          "$section": {
            ".validate": "$section.matches(/^(home|chat|games|watch|memories|movies|tasks|vault|other|together)$/) && newData.isNumber() && newData.val() >= (data.exists() ? data.val() : 0) && newData.val() <= (data.exists() ? data.val() : 0) + 3600"
          }
        }
      },
      "daily": {
        "$p": {
          ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && root.child('pinTry').child(auth.uid).child('person').val() === $p",
          "$day": {
            ".validate": "$day.matches(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/) && newData.isNumber() && newData.val() >= (data.exists() ? data.val() : 0) && newData.val() <= (data.exists() ? data.val() : 0) + 3600"
          }
        }
      }
    },
    "chatMe": {
      "$p": {
        ".read": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && $p === root.child('pinTry').child(auth.uid).child('person').val()",
        ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && $p === root.child('pinTry').child(auth.uid).child('person').val()",
        "favorites": {
          "$mid": {
            ".validate": "newData.isNumber() && newData.val() === now && root.child('chat').child('messages').child($mid).exists()"
          }
        },
        "hidden": {
          "$mid": {
            ".validate": "newData.val() === true"
          }
        },
        "$other": {
          ".validate": false
        }
      }
    },
    "love": {
      ".read": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val())",
      "events": {
        ".indexOn": [
          "at"
        ],
        "$id": {
          ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && !data.exists()",
          ".validate": "newData.hasChildren(['from', 'emoji', 'text', 'at']) && newData.parent().parent().child('last').child(root.child('pinTry').child(auth.uid).child('person').val()).val() === now",
          "from": {
            ".validate": "newData.val() === root.child('pinTry').child(auth.uid).child('person').val()"
          },
          "emoji": {
            ".validate": "newData.isString() && newData.val().length >= 1 && newData.val().length <= 16"
          },
          "text": {
            ".validate": "newData.isString() && newData.val().length >= 1 && newData.val().length <= 60"
          },
          "at": {
            ".validate": "newData.val() === now"
          },
          "$other": {
            ".validate": false
          }
        }
      },
      "last": {
        "$p": {
          ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && $p === root.child('pinTry').child(auth.uid).child('person').val()",
          ".validate": "newData.val() === now && (!data.exists() || now - data.val() >= 10000)"
        }
      },
      "custom": {
        "$p": {
          ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && $p === root.child('pinTry').child(auth.uid).child('person').val()",
          "$id": {
            ".validate": "newData.hasChildren(['emoji', 'text'])",
            "emoji": {
              ".validate": "newData.isString() && newData.val().length >= 1 && newData.val().length <= 16"
            },
            "text": {
              ".validate": "newData.isString() && newData.val().length >= 1 && newData.val().length <= 60"
            },
            "$other": {
              ".validate": false
            }
          }
        }
      },
      "seen": {
        "$p": {
          ".write": "auth != null && (root.child('pinTry').child(auth.uid).child('pin').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val() || root.child('pinTry').child(auth.uid).child('pinText').val() === root.child('secrets').child('pins').child(root.child('pinTry').child(auth.uid).child('person').val()).val()) && $p === root.child('pinTry').child(auth.uid).child('person').val()",
          ".validate": "newData.isNumber() && newData.val() <= now + 60000 && (!data.exists() || newData.val() >= data.val())"
        }
      }
    }
  }
}
```

## 2) Cloud Firestore kuralları

Firebase Console → **Firestore Database** → **Kurallar (Rules)** sekmesi → hepsini sil → aşağıdakini yapıştır → **Yayınla (Publish)**.

```
rules_version = '2';
// Bizim Kutu — Cloud Firestore güvenlik kuralları
// Varsayılan: her şey kapalı. Yalnızca iki UID, yalnızca couples/main altında, yalnızca şema-uyumlu veri.
// Genel joker (/{document=**}) izin kuralı YOKTUR; böylece özel kurallar etkisiz kalmaz.
service cloud.firestore {
  match /databases/{database}/documents {

    // ---- Kimlik: PIN ile doğrulanmış cihaz ----
    // Her cihaz anonim Firebase oturumu açar ve pinTry/{cihaz} kaydına {pin, person, n} yazar.
    // Kayıttaki PIN, yalnızca kuralların okuyabildiği secrets/pins belgesiyle eşleşiyorsa
    // cihaz "person" (Cuma veya İlayda) kimliğiyle işlem yapabilir. PIN'ler sitenin kodunda yoktur.
    function signedIn() { return request.auth != null; }
    // secrets/pins: istemciler okuyamaz. Konsolda yazım farkları (tırnak, boşluk, sayı/metin,
    // baştaki sıfırın düşmesi) sorun olmasın diye yalnızca rakamlar karşılaştırılır.
    function pins() { return get(/databases/$(database)/documents/secrets/pins).data; }
    function digits(v) { return string(v).replace('[^0-9]', ''); }
    function pinMatches(t, secret) {
      return t.pinText == digits(secret) || string(t.pin) == digits(secret);
    }
    function tryPath() { return /databases/$(database)/documents/pinTry/$(request.auth.uid); }
    function tryDoc() { return get(tryPath()).data; }
    function isCouple() {
      return signedIn() && exists(tryPath())
        && tryDoc().person in ['pt0Kmbc9rqdJekFyvA1wLItUnxw1', 'cf6RqCRF6dPEWtSR1L9Dm2Uv4Ap1']
        && pinMatches(tryDoc(), pins()[tryDoc().person]);
    }
    function me() { return tryDoc().person; }
    function partner() {
      return me() == 'pt0Kmbc9rqdJekFyvA1wLItUnxw1' ? 'cf6RqCRF6dPEWtSR1L9Dm2Uv4Ap1' : 'pt0Kmbc9rqdJekFyvA1wLItUnxw1';
    }
    function isCoupleUid(u) { return u in ['pt0Kmbc9rqdJekFyvA1wLItUnxw1', 'cf6RqCRF6dPEWtSR1L9Dm2Uv4Ap1']; }
    // ---- Kasa: sabit kasa PIN'i (secrets/pins.vault) ile doğrulanmış cihaz, 15 dakika geçerli ----
    function vaultPath() { return /databases/$(database)/documents/vaultTry/$(request.auth.uid); }
    function vaultDoc() { return get(vaultPath()).data; }
    function vaultOk() {
      return signedIn() && exists(vaultPath())
        && pinMatches(vaultDoc(), pins().vault)
        && request.time < vaultDoc().at + duration.value(15, 'm');
    }
    function d() { return request.resource.data; }
    function str(f, min, max) { return d()[f] is string && d()[f].size() >= min && d()[f].size() <= max; }
    function isoDate(f) { return d()[f] is string && d()[f].matches('^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'); }
    function exactKeys(keys) { return d().keys().hasOnly(keys) && d().keys().hasAll(keys); }
    // Oluşturan ve zaman damgaları: başka kullanıcı adına veri yazılamaz, istemci saati kullanılamaz.
    function created() {
      return d().createdBy == me() && d().createdAt == request.time && d().updatedBy == me() && d().updatedAt == request.time;
    }
    // Çöp kutusu alanları (isteğe bağlı): taşırken sunucu zamanı + ben; geri alırken null + ''.
    function trashOk() {
      return (!('trashedAt' in d()) || d().trashedAt == null || d().trashedAt == request.time
          || (resource != null && 'trashedAt' in resource.data && d().trashedAt == resource.data.trashedAt))
        && (!('trashedBy' in d()) || d().trashedBy == '' || d().trashedBy == me()
          || (resource != null && 'trashedBy' in resource.data && d().trashedBy == resource.data.trashedBy));
    }
    function opt(f) { return !(f in d()); }
    function optStr(f, min, max) { return opt(f) || str(f, min, max); }
    function num(f, min, max) { return (d()[f] is int || d()[f] is float) && d()[f] >= min && d()[f] <= max; }
    function listMax(f, max) { return d()[f] is list && d()[f].size() <= max; }
    function dateOrEmpty(f) { return d()[f] == '' || isoDate(f); }
    function timeOrEmpty(f) { return d()[f] is string && (d()[f] == '' || d()[f].matches('^([01][0-9]|2[0-3]):[0-5][0-9]$')); }
    function updated() {
      return d().createdBy == resource.data.createdBy && d().createdAt == resource.data.createdAt
        && d().updatedBy == me() && d().updatedAt == request.time;
    }

    // ---- PIN denemeleri: her deneme sayılır, sayaç atlanamaz/sıfırlanamaz, cihaz başına en fazla 10 ----
    match /pinTry/{deviceId} {
      function validTry() {
        // PIN hem sayı (0123 → 123) hem metin ("0123") olarak gönderilir; secrets/pins hangisiyle kaydedildiyse eşleşir.
        return d().keys().hasOnly(['pin', 'pinText', 'person', 'n']) && d().keys().hasAll(['pin', 'pinText', 'person', 'n'])
          && d().pin is int && d().pin >= 0 && d().pin <= 9999
          && d().pinText is string && d().pinText.matches('^[0-9]{4}$')
          && d().person in ['pt0Kmbc9rqdJekFyvA1wLItUnxw1', 'cf6RqCRF6dPEWtSR1L9Dm2Uv4Ap1']
          && d().n is int && d().n <= 10;
      }
      allow read: if signedIn() && request.auth.uid == deviceId;
      allow create: if signedIn() && request.auth.uid == deviceId && validTry() && d().n == 1;
      allow update: if signedIn() && request.auth.uid == deviceId && validTry() && d().n == resource.data.n + 1;
      allow delete: if false;
    }
    // PIN'ler: istemciler asla okuyamaz/yazamaz (Firebase Console'dan girilir).
    // ---- Kasa PIN denemeleri: cihaz başına 10 dakikada en fazla 10 deneme ----
    match /vaultTry/{deviceId} {
      function validVaultTry() {
        return d().keys().hasOnly(['pin', 'pinText', 'n', 'at']) && d().keys().hasAll(['pin', 'pinText', 'n', 'at'])
          && d().pin is int && d().pin >= 0 && d().pin <= 9999
          && d().pinText is string && d().pinText.matches('^[0-9]{4}$')
          && d().n is int && d().n >= 1 && d().n <= 10 && d().at == request.time;
      }
      allow read: if signedIn() && request.auth.uid == deviceId && isCouple();
      allow create: if signedIn() && request.auth.uid == deviceId && isCouple() && validVaultTry() && d().n == 1;
      allow update: if signedIn() && request.auth.uid == deviceId && isCouple() && validVaultTry()
        && (d().n == resource.data.n + 1 || (d().n == 1 && request.time > resource.data.at + duration.value(10, 'm')));
      allow delete: if false;
    }
    match /secrets/{doc} {
      allow read, write: if false;
    }

    match /couples/main {
      allow read: if isCouple();
      allow write: if false;

      // ---------------- Anılar ----------------
      match /memories/{id} {
        function valid() {
          return d().keys().hasOnly(['title', 'date', 'description', 'emoji', 'category', 'favorite', 'place', 'reactions', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt', 'trashedAt', 'trashedBy'])
            && d().keys().hasAll(['title', 'date', 'description', 'emoji', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt'])
            && str('title', 1, 80) && isoDate('date') && str('description', 0, 2000) && str('emoji', 1, 16)
            && (opt('category') || d().category in ['', 'date', 'travel', 'special', 'daily', 'funny', 'milestone', 'other'])
            && (opt('favorite') || d().favorite is bool) && optStr('place', 0, 80)
            && (opt('reactions') || (d().reactions is map && d().reactions.keys().hasOnly(['pt0Kmbc9rqdJekFyvA1wLItUnxw1', 'cf6RqCRF6dPEWtSR1L9Dm2Uv4Ap1'])))
            && trashOk();
        }
        // Tepki: yalnızca kendi tepkini ekler/değiştirir/kaldırırsın; başka alan değişmez.
        function reactOnly() {
          return d().diff(resource.data).affectedKeys().hasOnly(['reactions'])
            && d().reactions is map && d().reactions.keys().hasOnly(['pt0Kmbc9rqdJekFyvA1wLItUnxw1', 'cf6RqCRF6dPEWtSR1L9Dm2Uv4Ap1'])
            && d().reactions.diff(resource.data.get('reactions', {})).affectedKeys().hasOnly([me()])
            && (!(me() in d().reactions) || (d().reactions[me()] is string && d().reactions[me()].size() >= 1 && d().reactions[me()].size() <= 16));
        }
        allow read: if isCouple();
        allow create: if isCouple() && valid() && created();
        allow update: if isCouple() && ((valid() && updated()) || reactOnly());
        allow delete: if isCouple();
        match /comments/{cid} {
          allow read: if isCouple();
          allow create: if isCouple() && exactKeys(['text', 'createdBy', 'createdAt']) && str('text', 1, 500)
            && d().createdBy == me() && d().createdAt == request.time;
          allow update: if false;
          allow delete: if isCouple() && resource.data.createdBy == me();
        }
      }

      // ---------------- Film & dizi ----------------
      match /movies/{id} {
        function valid() {
          return d().keys().hasOnly(['title', 'kind', 'genre', 'description', 'status', 'favorite', 'rating', 'comment', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt', 'trashedAt', 'trashedBy'])
            && d().keys().hasAll(['title', 'kind', 'genre', 'description', 'status', 'favorite', 'rating', 'comment', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt']) && trashOk()
            && str('title', 1, 120) && d().kind in ['film', 'dizi'] && str('genre', 0, 40) && str('description', 0, 1000)
            && d().status in ['watchlist', 'watching', 'watched'] && d().favorite is bool
            && d().rating is int && d().rating >= 0 && d().rating <= 5 && str('comment', 0, 1000);
        }
        allow read: if isCouple();
        allow create: if isCouple() && valid() && created();
        allow update: if isCouple() && valid() && updated();
        allow delete: if isCouple();
      }

      // ---------------- Görevler ----------------
      match /tasks/{id} {
        function valid() {
          return d().keys().hasOnly(['title', 'description', 'dueDate', 'priority', 'done', 'doneBy', 'doneAt', 'category', 'owner', 'status', 'steps', 'repeat', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt', 'trashedAt', 'trashedBy'])
            && d().keys().hasAll(['title', 'description', 'dueDate', 'priority', 'done', 'doneBy', 'doneAt', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt'])
            && (opt('category') || d().category in ['home', 'shopping', 'travel', 'date', 'work', 'health', 'gift', 'other'])
            && (opt('owner') || d().owner in ['both', 'pt0Kmbc9rqdJekFyvA1wLItUnxw1', 'cf6RqCRF6dPEWtSR1L9Dm2Uv4Ap1'])
            && (opt('status') || d().status in ['waiting', 'doing', 'done', 'postponed'])
            && (opt('steps') || listMax('steps', 40))
            && (opt('repeat') || d().repeat in ['none', 'daily', 'weekly', 'monthly'])
            && trashOk()
            && str('title', 1, 120) && str('description', 0, 1000)
            && (d().dueDate == '' || isoDate('dueDate'))
            && d().priority in ['low', 'medium', 'high'] && d().done is bool
            && (d().doneBy == '' || isCoupleUid(d().doneBy))
            && (d().doneAt == null || d().doneAt is timestamp);
        }
        // Tamamlandı işaretlenirken: işaretleyen ben olmalıyım ve zaman sunucu saati olmalı.
        function doneOk() {
          return (d().done == false && d().doneBy == '' && d().doneAt == null)
            || (d().done == true && resource != null && resource.data.done == true
                && d().doneBy == resource.data.doneBy && d().doneAt == resource.data.doneAt)
            || (d().done == true && d().doneBy == me() && d().doneAt == request.time);
        }
        allow read: if isCouple();
        allow create: if isCouple() && valid() && created()
          && ((d().done == false && d().doneBy == '' && d().doneAt == null) || (d().done == true && d().doneBy == me() && d().doneAt == request.time));
        allow update: if isCouple() && valid() && updated() && doneOk();
        allow delete: if isCouple();
      }

      // ---------------- Hikâyeler (oyun 6) ----------------
      match /stories/{id} {
        allow read: if isCouple();
        allow create: if isCouple()
          && exactKeys(['title', 'opening', 'text', 'lines', 'authors', 'sessionId', 'createdBy', 'createdAt'])
          && str('title', 1, 80) && str('opening', 1, 300) && str('text', 1, 20000)
          && d().lines is list && d().lines.size() <= 31 && d().authors is map
          && str('sessionId', 1, 64) && d().createdBy == me() && d().createdAt == request.time;
        allow update: if false;
        allow delete: if isCouple();
      }

      // ---------------- Soru-cevap geçmişi (oyun 7) ----------------
      // Her kullanıcı yalnızca KENDİ cevabını yazabilir.
      match /qaAnswers/{id} {
        allow read: if isCouple();
        allow create: if isCouple()
          && exactKeys(['qid', 'category', 'question', 'answers', 'sessionId', 'createdBy', 'createdAt'])
          && d().qid is int && d().qid >= 1 && d().qid <= 2000
          && str('category', 1, 40) && str('question', 1, 300) && str('sessionId', 1, 64)
          && d().answers is map && d().answers.keys().hasOnly([me()])
          && d().answers[me()] is string && d().answers[me()].size() <= 1000
          && d().createdBy == me() && d().createdAt == request.time;
        allow update: if isCouple()
          && d().diff(resource.data).affectedKeys().hasOnly(['answers'])
          && d().answers.diff(resource.data.answers).affectedKeys().hasOnly([me()])
          && d().answers[me()] is string && d().answers[me()].size() <= 1000;
        allow delete: if false;
      }

      // ---------------- Profiller ----------------
      match /profiles/{uid} {
        allow read: if isCouple();
        allow create, update: if isCouple() && uid == me()
          && d().keys().hasOnly(['nickname', 'prefs', 'updatedAt'])
          && (!('nickname' in d()) || (d().nickname is string && d().nickname.size() <= 24))
          && (!('prefs' in d()) || (d().prefs is map && d().prefs.keys().hasOnly(['theme', 'reduceMotion', 'notif', 'system', 'lockAfter', 'chat', 'home', 'hidePreview', 'fontSize', 'vibrate', 'sound', 'avatar', 'hideLastSeen', 'watch', 'movieGenres'])))
          && d().updatedAt == request.time;
        allow delete: if false;
      }

      // ---------------- Özel kasa ----------------
      // Sunucuda YALNIZCA şifreli veri bulunur; okuma/yazma için kasa PIN'i doğrulanmış olmalı (vaultOk).
      match /vault/{docId} {
        function validConfig() {
          return d().keys().hasOnly(['v', 'salt', 'iterations', 'check', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt'])
            && d().v == 1 && str('salt', 16, 64) && d().iterations is int && d().iterations >= 100000 && d().iterations <= 10000000
            && d().check is map && d().check.keys().hasOnly(['iv', 'ct']) && d().check.iv is string && d().check.ct is string
            && d().check.ct.size() <= 512;
        }
        allow read: if isCouple() && vaultOk() && docId == 'config';
        allow create: if isCouple() && vaultOk() && docId == 'config' && validConfig() && created();
        allow update: if isCouple() && vaultOk() && docId == 'config' && validConfig() && updated();
        allow delete: if false;
      }
      match /vaultNotes/{id} {
        function valid() {
          return exactKeys(['v', 'iv', 'ct', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt'])
            && d().v == 1 && str('iv', 8, 64) && str('ct', 1, 30000);
        }
        allow read: if isCouple() && vaultOk();
        allow create: if isCouple() && vaultOk() && valid() && created();
        allow update: if isCouple() && vaultOk() && valid() && updated();
        allow delete: if isCouple() && vaultOk();
      }


      // ================= 2.0 Aşama 4–6: Ortak Alan =================
      // ---------------- Takvim ----------------
      match /events/{id} {
        function valid() {
          return d().keys().hasOnly(['title', 'date', 'time', 'category', 'color', 'repeat', 'remind', 'note', 'done', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt', 'trashedAt', 'trashedBy'])
            && d().keys().hasAll(['title', 'date', 'time', 'category', 'color', 'repeat', 'remind', 'note', 'done', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt'])
            && str('title', 1, 80) && isoDate('date') && timeOrEmpty('time')
            && d().category in ['date', 'birthday', 'anniversary', 'travel', 'special', 'plan', 'movie', 'reminder', 'other']
            && d().color in ['rose', 'peach', 'sun', 'mint', 'sky', 'lilac', 'plum', 'gray']
            && d().repeat in ['none', 'weekly', 'monthly', 'yearly'] && d().remind in [-1, 0, 15, 60, 1440]
            && str('note', 0, 1000) && d().done is bool
            && trashOk();
        }
        allow read: if isCouple();
        allow create: if isCouple() && valid() && created();
        allow update: if isCouple() && valid() && updated();
        allow delete: if isCouple();
      }
      // ---------------- Buluşma planlayıcısı ----------------
      match /plans/{id} {
        function valid() {
          return d().keys().hasOnly(['title', 'date', 'time', 'city', 'place', 'mapUrl', 'budget', 'status', 'activities', 'prep', 'gifts', 'notes', 'memoryId', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt', 'trashedAt', 'trashedBy'])
            && d().keys().hasAll(['title', 'date', 'time', 'city', 'place', 'mapUrl', 'budget', 'status', 'activities', 'prep', 'gifts', 'notes', 'memoryId', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt'])
            && str('title', 1, 80) && dateOrEmpty('date') && timeOrEmpty('time') && str('city', 0, 60) && str('place', 0, 80)
            && d().mapUrl is string && d().mapUrl.size() <= 500 && (d().mapUrl == '' || d().mapUrl.matches('^https://.+'))
            && num('budget', 0, 100000000) && d().status in ['planning', 'confirmed', 'done', 'postponed', 'cancelled']
            && listMax('activities', 30) && listMax('prep', 40) && listMax('gifts', 30) && str('notes', 0, 2000) && str('memoryId', 0, 64)
            && trashOk();
        }
        allow read: if isCouple();
        allow create: if isCouple() && valid() && created();
        allow update: if isCouple() && valid() && updated();
        allow delete: if isCouple();
      }
      // ---------------- Hayaller / hedefler ----------------
      match /goals/{id} {
        function valid() {
          return d().keys().hasOnly(['title', 'description', 'category', 'priority', 'targetDate', 'progress', 'steps', 'notes', 'done', 'doneBy', 'doneAt', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt', 'trashedAt', 'trashedBy'])
            && d().keys().hasAll(['title', 'description', 'category', 'priority', 'targetDate', 'progress', 'steps', 'notes', 'done', 'doneBy', 'doneAt', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt'])
            && str('title', 1, 80) && str('description', 0, 1000)
            && d().category in ['travel', 'marriage', 'home', 'shopping', 'education', 'career', 'saving', 'activity', 'other']
            && d().priority in ['high', 'medium', 'low'] && dateOrEmpty('targetDate') && d().progress is int && d().progress >= 0 && d().progress <= 100
            && listMax('steps', 40) && str('notes', 0, 2000) && d().done is bool
            && ((d().done == false && d().doneBy == '' && d().doneAt == null)
              || (d().done == true && resource != null && resource.data.done == true && d().doneBy == resource.data.doneBy && d().doneAt == resource.data.doneAt)
              || (d().done == true && d().doneBy == me() && d().doneAt == request.time))
            && trashOk();
        }
        allow read: if isCouple();
        allow create: if isCouple() && valid() && created();
        allow update: if isCouple() && valid() && updated();
        allow delete: if isCouple();
      }
      // ---------------- İlişki zaman çizelgesi (elle eklenen olaylar) ----------------
      match /timeline/{id} {
        function valid() {
          return d().keys().hasOnly(['title', 'date', 'kind', 'emoji', 'description', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt', 'trashedAt', 'trashedBy'])
            && d().keys().hasAll(['title', 'date', 'kind', 'emoji', 'description', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt'])
            && str('title', 1, 80) && isoDate('date') && d().kind in ['met', 'couple', 'firstDate', 'special', 'travel', 'moment', 'goal']
            && str('emoji', 1, 16) && str('description', 0, 1000)
            && trashOk();
        }
        allow read: if isCouple();
        allow create: if isCouple() && valid() && created();
        allow update: if isCouple() && valid() && updated();
        allow delete: if isCouple();
      }
      // ---------------- Birikim hedefleri (yalnızca kayıt; gerçek para hareketi yok) ----------------
      match /savings/{id} {
        function valid() {
          return d().keys().hasOnly(['title', 'target', 'targetDate', 'kind', 'emoji', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt', 'trashedAt', 'trashedBy'])
            && d().keys().hasAll(['title', 'target', 'targetDate', 'kind', 'emoji', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt'])
            && str('title', 1, 80) && num('target', 1, 1000000000) && dateOrEmpty('targetDate')
            && d().kind in ['general', 'date', 'travel', 'home', 'gift', 'other'] && str('emoji', 1, 16)
            && trashOk();
        }
        allow read: if isCouple();
        allow create: if isCouple() && valid() && created();
        allow update: if isCouple() && valid() && updated();
        allow delete: if isCouple();
      }
      // ---------------- Ortak harcamalar ----------------
      match /expenses/{id} {
        function valid() {
          return d().keys().hasOnly(['title', 'amount', 'category', 'date', 'paidBy', 'note', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt', 'trashedAt', 'trashedBy'])
            && d().keys().hasAll(['title', 'amount', 'category', 'date', 'paidBy', 'note', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt'])
            && str('title', 1, 80) && num('amount', 0.01, 1000000000) && isoDate('date') && isCoupleUid(d().paidBy)
            && d().category in ['food', 'date', 'travel', 'gift', 'fun', 'transport', 'home', 'shopping', 'other'] && str('note', 0, 300)
            && trashOk();
        }
        allow read: if isCouple();
        allow create: if isCouple() && valid() && created();
        allow update: if isCouple() && valid() && updated();
        allow delete: if isCouple();
      }
      // Birikim katkıları: yalnızca eklenir (değiştirilemez); kişi yalnızca KENDİ katkısını yazar/siler.
      match /savingsLog/{id} {
        allow read: if isCouple();
        allow create: if isCouple() && exactKeys(['goalId', 'amount', 'date', 'note', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt']) && created()
          && str('goalId', 1, 64) && num('amount', -1000000000, 1000000000) && d().amount != 0 && isoDate('date') && str('note', 0, 120);
        allow update: if false;
        allow delete: if isCouple() && resource.data.createdBy == me();
      }
      // ---------------- Günlük ruh hali: belge kimliği {kişi}_{tarih}; herkes yalnızca kendi ruh halini yazar ----------------
      match /moods/{id} {
        allow read: if isCouple();
        allow create, update: if isCouple() && exactKeys(['uid', 'date', 'mood', 'note', 'answers', 'updatedAt'])
          && d().uid == me() && isoDate('date') && id == me() + '_' + d().date
          && d().mood in ['ecstatic', 'happy', 'calm', 'romantic', 'missing', 'normal', 'tired', 'sad', 'angry', 'worried']
          && str('note', 0, 280) && d().answers is map && d().answers.size() <= 6 && d().answers.keys().hasOnly(['0', '1', '2', '3', '4', '5'])
          && d().updatedAt == request.time;
        allow delete: if isCouple() && resource.data.uid == me();
      }
      // ---------------- Mektuplar: zarf (herkes görür) + içerik (zaman kilidi SUNUCUDA) ----------------
      match /letters/{id} {
        allow read: if isCouple();
        allow create: if isCouple() && exactKeys(['from', 'to', 'title', 'kind', 'envelope', 'openAt', 'readAt', 'createdAt'])
          && d().from == me() && (d().to == partner() || d().to == 'both') && str('title', 1, 80)
          && d().kind in ['now', 'date', 'birthday', 'anniversary', 'sad', 'miss', 'lonely', 'happy', 'meetup', 'capsule']
          && d().envelope in ['rose', 'cream', 'lavender', 'night', 'gold']
          && (d().openAt == null || (d().openAt is timestamp && d().openAt > request.time))
          && d().readAt == null && d().createdAt == request.time;
        // Alıcı yalnızca "okundu" zamanını, açılma zamanı geldiyse ve bir kez yazabilir.
        allow update: if isCouple() && (resource.data.to == me() || resource.data.to == 'both') && resource.data.from != me()
          && d().diff(resource.data).affectedKeys().hasOnly(['readAt']) && resource.data.readAt == null && d().readAt == request.time
          && (resource.data.openAt == null || request.time >= resource.data.openAt);
        allow delete: if isCouple() && resource.data.from == me();
      }
      match /letterBodies/{id} {
        function env() { return get(/databases/$(database)/documents/couples/main/letters/$(id)).data; }
        // Yazan her zaman okur; alıcı yalnızca açılma zamanı geldiyse (request.time = sunucu saati).
        allow get: if isCouple() && (resource.data.from == me()
          || ((env().to == me() || env().to == 'both') && (env().openAt == null || request.time >= env().openAt)));
        allow list: if false;
        allow create: if isCouple() && exactKeys(['from', 'text', 'createdAt']) && d().from == me() && str('text', 1, 5000)
          && d().createdAt == request.time
          && getAfter(/databases/$(database)/documents/couples/main/letters/$(id)).data.from == me();
        allow update: if false;
        allow delete: if isCouple() && resource.data.from == me();
      }
      // ---------------- Birbirimizi tanıyalım: herkes yalnızca kendi kartını yazar ----------------
      match /about/{uid} {
        allow read: if isCouple();
        allow create, update: if isCouple() && uid == me() && exactKeys(['fields', 'custom', 'updatedAt'])
          && d().fields is map && d().fields.size() <= 60 && listMax('custom', 30) && d().updatedAt == request.time;
        allow delete: if false;
      }
      // ---------------- Soru-Cevap: mühürlü cevaplar ----------------
      // Kimlik {soru}_{kişi}. Karşı tarafın cevabı, ben de aynı soruyu cevaplayana kadar OKUNAMAZ.
      match /qaSealed/{id} {
        allow get: if isCouple() && (resource.data.uid == me()
          || exists(/databases/$(database)/documents/couples/main/qaSealed/$(string(resource.data.qid) + '_' + me())));
        allow list: if isCouple() && resource.data.uid == me();
        allow create: if isCouple() && exactKeys(['qid', 'uid', 'text', 'createdAt']) && d().uid == me()
          && d().qid is int && d().qid >= 1 && d().qid <= 2000 && id == string(d().qid) + '_' + me()
          && str('text', 1, 1000) && d().createdAt == request.time;
        allow update, delete: if false;
      }
      match /qaFav/{uid} {
        allow read: if isCouple();
        allow create, update: if isCouple() && uid == me() && exactKeys(['uid', 'ids', 'updatedAt']) && d().uid == me()
          && listMax('ids', 500) && d().updatedAt == request.time;
        allow delete: if false;
      }

      // ---------------- Bildirimler ----------------
      match /notifications/{id} {
        allow read: if isCouple() && resource.data.to == me();
        allow create: if isCouple()
          && exactKeys(['type', 'to', 'from', 'title', 'body', 'link', 'read', 'createdAt'])
          && d().from == me() && d().to == partner()
          && d().type in ['message', 'game_invite', 'game_accept', 'memory', 'task', 'task_done', 'love', 'mood', 'letter', 'question', 'event', 'plan', 'goal', 'comment']
          && str('title', 1, 80) && str('body', 0, 200) && str('link', 0, 100)
          && d().read == false && d().createdAt == request.time;
        allow update: if isCouple() && resource.data.to == me()
          && d().diff(resource.data).affectedKeys().hasOnly(['read']) && d().read is bool;
        allow delete: if isCouple() && resource.data.to == me();
      }
    }
  }
}
```

## 3) Firestore dizinleri (index)

Yalnızca bir bileşik dizin gerekir ve Aşama 1'de zaten eklendiyse tekrar eklemene gerek yok:

| Koleksiyon | Alan 1 | Alan 2 | Kapsam |
|---|---|---|---|
| `notifications` | `to` Artan (Ascending) | `createdAt` Azalan (Descending) | Koleksiyon |

Console → Firestore → **Dizinler (Indexes)** → **Bileşik (Composite)** → **Dizin oluştur**. Ya da Firebase CLI ile:

```json
{
  "indexes": [
    {
      "collectionGroup": "notifications",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "to", "order": "ASCENDING" },
        { "fieldPath": "createdAt", "order": "DESCENDING" }
      ]
    }
  ],
  "fieldOverrides": []
}
```

2.0 ile gelen yeni sayfaların (takvim, buluşmalar, mektuplar, ruh hali, hedefler, birikim,
çöp kutusu, sorular) sorguları tek alanlı olduğu için **ek dizin gerekmez** (Firestore bunları otomatik dizinler).

## Kontrol listesi

1. Realtime Database kurallarını yayınla.
2. Firestore kurallarını yayınla.
3. `notifications` dizini "Etkin (Enabled)" görünüyor mu bak.
4. Siteyi yenile; giriş yap. "İzin reddedildi (permission-denied)" görürsen kuralların tamamını
   yapıştırdığından ve **Yayınla**'ya bastığından emin ol.

## Bu kurallar neyi korur? (özet)

- Yalnızca iki UID (Cuma, İlayda) ve doğru PIN girilmiş cihazlar veri okuyup yazabilir; e-posta/isim ile yetki verilmez.
- **Mektuplar:** zarf ikinize görünür; içerik (`letterBodies`) alıcıya ancak açılma zamanı **sunucu saatine** göre geldiğinde okunur.
- **Günün sorusu / Gizli Cevap / Kim Daha Çok / Hangisini Seçerdin / Beni Tahmin Et / Çift Bilgi Yarışması:** karşı tarafın cevabı, sen kendi cevabını yazmadan **okunamaz**; yazılan cevap değiştirilemez.
- **Amiral Battı:** gemi konumları (`games/private`) yalnızca sahibine okunur; oyun durumunda sadece SHA-256 taahhüdü vardır.
- **Çiz ve Tahmin Et:** çizimler Storage yerine koordinat olarak RTDB'ye yazılır; yalnızca o turun çizeni çizgi ekleyebilir. Kelime yalnızca çizene okunur.
- **Özel kasa:** yapılandırma ve notlar yalnızca kasa PIN'i doğrulanmış cihaza okunur; notlar ayrıca uçtan uca şifrelidir.
- **Çöp kutusu:** taşıma zamanı sunucu saati ve taşıyan kişi doğrulanır. Sohbet mesajları çöp kutusuna düşmez.
- **Ruh hali / Hakkımızda / profil:** herkes yalnızca kendi kaydını yazar.
