//! Checks what comes from outside against a shape, and says what is wrong in zod's words and order.

use super::json::LARGEST_WHOLE;
use serde_json::{Map, Value, json};

/// The shapes the inputs and the MCP protocol need, and no other.
pub enum Shape {
    Anything,
    Text,
    YesNo,
    Whole {
        at_least: Option<i64>,
    },
    Choice(Vec<String>),
    /// This text and no other.
    Exactly(&'static str),
    List {
        of: Box<Shape>,
        at_least: usize,
    },
    /// Any keys, each with a value of this shape.
    MapOf(Box<Shape>),
    Object {
        fields: Vec<Field>,
        rest: Rest,
    },
    /// The first of these that fits.
    Either(Vec<Shape>),
}

pub struct Field {
    pub name: String,
    pub shape: Shape,
    pub optional: bool,
}

/// What becomes of a key an object does not name.
#[derive(Clone, Copy, PartialEq)]
pub enum Rest {
    Refused,
    Dropped,
    Kept,
}

/// What is wrong at one place.
#[derive(Debug, PartialEq)]
pub struct Problem {
    /// What zod says of it beside the place and the sentence, in its order.
    details: Vec<(&'static str, Value)>,
    pub path: Vec<Value>,
    pub message: String,
}

impl Problem {
    /// The keys down to the place, with points between them; empty when it is the whole.
    pub fn at(&self) -> String {
        let keys = self.path.iter().map(|key| match key {
            Value::String(key) => key.clone(),
            other => other.to_string(),
        });
        keys.collect::<Vec<_>>().join(".")
    }

    fn as_json(&self) -> Value {
        let mut map = Map::new();
        for (key, value) in &self.details {
            map.insert((*key).into(), value.clone());
        }
        map.insert("path".into(), Value::Array(self.path.clone()));
        map.insert("message".into(), self.message.clone().into());
        Value::Object(map)
    }
}

/// The text of a `ZodError`.
pub fn error_text(problems: &[Problem]) -> String {
    let all: Vec<Value> = problems.iter().map(Problem::as_json).collect();
    serde_json::to_string_pretty(&all).expect("problems can be written as JSON")
}

/// An object of these fields; a name that ends in `?` may be missing.
pub fn object<const N: usize>(rest: Rest, fields: [(&str, Shape); N]) -> Shape {
    let fields = fields
        .into_iter()
        .map(|(name, shape)| Field {
            name: name.trim_end_matches('?').into(),
            shape,
            optional: name.ends_with('?'),
        })
        .collect();
    Shape::Object { fields, rest }
}

impl Shape {
    /// The shape a tool's JSON schema describes. It panics on what no tool has: contracts/tools.json is part of the
    /// program, and a test reads all of it.
    pub fn of(schema: &Value) -> Shape {
        let inner = |key: &str| Box::new(Shape::of(&schema[key]));
        match schema["type"].as_str() {
            Some("string") => match schema["enum"].as_array() {
                Some(all) => Shape::Choice(texts(all)),
                None => Shape::Text,
            },
            Some("boolean") => Shape::YesNo,
            Some("integer") => Shape::Whole {
                at_least: schema["minimum"].as_i64(),
            },
            Some("array") => Shape::List {
                of: inner("items"),
                at_least: schema["minItems"].as_u64().unwrap_or(0) as usize,
            },
            Some("object") if schema.get("propertyNames").is_some() => {
                Shape::MapOf(inner("additionalProperties"))
            }
            Some("object") => {
                let needed = texts(schema["required"].as_array().unwrap_or(&Vec::new()));
                let fields = schema["properties"].as_object().expect("properties");
                Shape::Object {
                    fields: fields
                        .iter()
                        .map(|(name, schema)| Field {
                            name: name.clone(),
                            shape: Shape::of(schema),
                            optional: !needed.contains(name),
                        })
                        .collect(),
                    rest: Rest::Refused,
                }
            }
            _ => panic!("no such shape: {schema}"),
        }
    }

    /// The value as the shape has it, its keys in the shape's order, or all that is wrong with it.
    pub fn check(&self, value: &Value) -> Result<Value, Vec<Problem>> {
        let mut problems = Vec::new();
        let read = self.read(Some(value), &mut Vec::new(), &mut problems);
        if problems.is_empty() {
            Ok(read)
        } else {
            Err(problems)
        }
    }

    pub fn fits(&self, value: &Value) -> bool {
        self.check(value).is_ok()
    }

    fn read(
        &self,
        value: Option<&Value>,
        path: &mut Vec<Value>,
        problems: &mut Vec<Problem>,
    ) -> Value {
        let mut wrong = |details: Vec<(&'static str, Value)>, message: String| {
            problems.push(Problem {
                details,
                path: path.clone(),
                message,
            });
            Value::Null
        };
        let mut not_a = |expected: &str| {
            wrong(
                vec![
                    ("expected", expected.into()),
                    ("code", "invalid_type".into()),
                ],
                format!(
                    "Invalid input: expected {expected}, received {}",
                    kind(value)
                ),
            )
        };
        let given = value.cloned().unwrap_or(Value::Null);
        match (self, value) {
            (Shape::Anything, _) => given,
            (Shape::Text, Some(Value::String(_))) => given,
            (Shape::Text, _) => not_a("string"),
            (Shape::YesNo, Some(Value::Bool(_))) => given,
            (Shape::YesNo, _) => not_a("boolean"),
            (Shape::Whole { at_least }, Some(Value::Number(number))) => {
                let read = number.as_f64().unwrap_or(f64::NAN);
                if read.fract() != 0.0 {
                    return wrong(
                        vec![
                            ("expected", "int".into()),
                            ("format", "safeint".into()),
                            ("code", "invalid_type".into()),
                        ],
                        "Invalid input: expected int, received number".into(),
                    );
                }
                let limit = LARGEST_WHOLE as i64;
                let mut beyond = |code: &str, key: &'static str, limit: i64, message: String| {
                    let note = "Integers must be within the safe integer range.";
                    wrong(
                        vec![
                            ("code", code.into()),
                            (key, limit.into()),
                            ("note", note.into()),
                            ("origin", "int".into()),
                            ("inclusive", true.into()),
                        ],
                        message,
                    );
                };
                if read > LARGEST_WHOLE {
                    let message = format!("Too big: expected int to be <={limit}");
                    beyond("too_big", "maximum", limit, message);
                }
                if read < -LARGEST_WHOLE {
                    let message = format!("Too small: expected int to be >=-{limit}");
                    beyond("too_small", "minimum", -limit, message);
                }
                if let Some(least) = at_least.filter(|&least| read < least as f64) {
                    let message = format!("Too small: expected number to be >={least}");
                    wrong(too_small("number", least), message);
                }
                given
            }
            (Shape::Whole { .. }, _) => not_a("number"),
            (Shape::Choice(all), Some(Value::String(text))) if all.contains(text) => given,
            (Shape::Choice(all), _) => {
                let named: Vec<String> = all.iter().map(|one| format!("\"{one}\"")).collect();
                wrong(
                    vec![("code", "invalid_value".into()), ("values", json!(all))],
                    format!("Invalid option: expected one of {}", named.join("|")),
                )
            }
            (Shape::Exactly(text), Some(Value::String(given))) if given == text => json!(given),
            (Shape::Exactly(text), _) => wrong(
                vec![("code", "invalid_value".into()), ("values", json!([text]))],
                format!("Invalid input: expected \"{text}\""),
            ),
            (Shape::List { of, at_least }, Some(Value::Array(list))) => {
                if list.len() < *at_least {
                    let message = format!("Too small: expected array to have >={at_least} items");
                    return wrong(too_small("array", *at_least as i64), message);
                }
                let mut read = Vec::with_capacity(list.len());
                for (i, one) in list.iter().enumerate() {
                    path.push(i.into());
                    read.push(of.read(Some(one), path, problems));
                    path.pop();
                }
                Value::Array(read)
            }
            (Shape::List { at_least, .. }, _) => {
                not_a("array");
                // a text has a length too, and that is checked all the same
                if let Some(text) = value.and_then(Value::as_str)
                    && text.encode_utf16().count() < *at_least
                {
                    let message =
                        format!("Too small: expected string to have >={at_least} characters");
                    wrong(too_small("string", *at_least as i64), message);
                }
                Value::Null
            }
            (Shape::MapOf(of), Some(Value::Object(map))) => {
                let mut read = Map::new();
                for (key, value) in map.iter().filter(|(key, _)| *key != "__proto__") {
                    path.push(key.clone().into());
                    read.insert(key.clone(), of.read(Some(value), path, problems));
                    path.pop();
                }
                Value::Object(read)
            }
            (Shape::MapOf(_), _) => not_a("record"),
            (Shape::Object { fields, rest }, Some(Value::Object(map))) => {
                let mut read = Map::new();
                for field in fields {
                    let value = map.get(&field.name);
                    if value.is_none() && field.optional {
                        continue;
                    }
                    path.push(field.name.clone().into());
                    read.insert(field.name.clone(), field.shape.read(value, path, problems));
                    path.pop();
                }
                let others: Vec<&String> = map
                    .keys()
                    .filter(|key| !fields.iter().any(|field| field.name == **key))
                    .collect();
                if *rest == Rest::Kept {
                    for key in others.iter().filter(|key| **key != "__proto__") {
                        read.insert((*key).clone(), map[*key].clone());
                    }
                } else if *rest == Rest::Refused && !others.is_empty() {
                    let named: Vec<String> =
                        others.iter().map(|key| format!("\"{key}\"")).collect();
                    let s = if others.len() > 1 { "s" } else { "" };
                    problems.push(Problem {
                        details: vec![
                            ("code", "unrecognized_keys".into()),
                            ("keys", json!(others)),
                        ],
                        path: path.clone(),
                        message: format!("Unrecognized key{s}: {}", named.join(", ")),
                    });
                }
                Value::Object(read)
            }
            (Shape::Object { .. }, _) => not_a("object"),
            (Shape::Either(shapes), _) => {
                let mut errors = Vec::new();
                for shape in shapes {
                    let mut own = Vec::new();
                    let read = shape.read(value, &mut Vec::new(), &mut own);
                    if own.is_empty() {
                        return read;
                    }
                    errors.push(own.iter().map(Problem::as_json).collect::<Vec<_>>());
                }
                wrong(
                    vec![("code", "invalid_union".into()), ("errors", json!(errors))],
                    "Invalid input".into(),
                )
            }
        }
    }
}

fn too_small(origin: &str, least: i64) -> Vec<(&'static str, Value)> {
    vec![
        ("origin", origin.into()),
        ("code", "too_small".into()),
        ("minimum", least.into()),
        ("inclusive", true.into()),
    ]
}

fn texts(list: &[Value]) -> Vec<String> {
    let text = |one: &Value| one.as_str().expect("a text").to_owned();
    list.iter().map(text).collect()
}

fn kind(value: Option<&Value>) -> &'static str {
    match value {
        None => "undefined",
        Some(Value::Null) => "null",
        Some(Value::Bool(_)) => "boolean",
        Some(Value::Number(_)) => "number",
        Some(Value::String(_)) => "string",
        Some(Value::Array(_)) => "array",
        Some(Value::Object(_)) => "object",
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// What is said of a value, as an operation's caller reads it.
    fn said(shape: &Shape, value: Value) -> Vec<String> {
        let problems = shape.check(&value).err().unwrap_or_default();
        let one = |problem: &Problem| format!("{}: {}", problem.at(), problem.message);
        problems.iter().map(one).collect()
    }

    fn whole(at_least: i64) -> Shape {
        Shape::Whole {
            at_least: Some(at_least),
        }
    }

    #[test]
    fn what_is_wrong_is_said_in_zods_words_and_order() {
        let list = Shape::List {
            of: Box::new(whole(0)),
            at_least: 1,
        };
        let shape = object(
            Rest::Refused,
            [
                ("list", list),
                ("kind?", Shape::Choice(vec!["a".into(), "b".into()])),
                ("either?", Shape::Either(vec![Shape::Text, whole(0)])),
            ],
        );
        for (value, expected) in [
            (json!({ "list": [1], "kind": "a", "either": 0 }), vec![]),
            (
                json!([]),
                vec![": Invalid input: expected object, received array"],
            ),
            (
                json!({}),
                vec!["list: Invalid input: expected array, received undefined"],
            ),
            (
                json!({ "z": 1, "y": 1, "list": [], "kind": "c", "either": null }),
                vec![
                    "list: Too small: expected array to have >=1 items",
                    "kind: Invalid option: expected one of \"a\"|\"b\"",
                    "either: Invalid input",
                    ": Unrecognized keys: \"z\", \"y\"",
                ],
            ),
            (
                json!({ "list": "" }),
                vec![
                    "list: Invalid input: expected array, received string",
                    "list: Too small: expected string to have >=1 characters",
                ],
            ),
            (
                json!({ "list": [1.5, -1, 1e300, -1e300, null] }),
                vec![
                    "list.0: Invalid input: expected int, received number",
                    "list.1: Too small: expected number to be >=0",
                    "list.2: Too big: expected int to be <=9007199254740991",
                    "list.3: Too small: expected int to be >=-9007199254740991",
                    "list.3: Too small: expected number to be >=0",
                    "list.4: Invalid input: expected number, received null",
                ],
            ),
        ] {
            assert_eq!(said(&shape, value.clone()), expected, "{value}");
        }
    }

    #[test]
    fn a_checked_value_has_the_shapes_keys_in_its_order() {
        let given = json!({ "x": 1, "b": 2, "a": 3 });
        let shape = |rest| object(rest, [("a", Shape::Anything), ("b", Shape::Anything)]);
        let kept = shape(Rest::Kept).check(&given).unwrap();
        assert_eq!(kept.to_string(), r#"{"a":3,"b":2,"x":1}"#);
        let dropped = shape(Rest::Dropped).check(&given).unwrap();
        assert_eq!(dropped.to_string(), r#"{"a":3,"b":2}"#);
    }

    #[test]
    fn an_error_is_written_as_zod_writes_it() {
        let problems = object(Rest::Dropped, [("n", whole(1))]).check(&json!({ "n": 0 }));
        let expected = r#"[
  {
    "origin": "number",
    "code": "too_small",
    "minimum": 1,
    "inclusive": true,
    "path": [
      "n"
    ],
    "message": "Too small: expected number to be >=1"
  }
]"#;
        assert_eq!(error_text(&problems.unwrap_err()), expected);
    }
}
