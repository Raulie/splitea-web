import Foundation

struct SpliteaContact: Equatable {
    var id: Int
    var fullName: String?
    var givenName: String?
    var familyName: String?

    var displayName: String { "" }

    static func == (left: SpliteaContact, right: SpliteaContact) -> Bool {
        left.id == right.id
    }
}

struct ParityCase: Decodable {
    let target: Int
    let people: [[String?]]
}

@main
enum ShortNameParity {
    static func main() throws {
        let input = try Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1]))
        let cases = try JSONDecoder().decode([ParityCase].self, from: input)
        let names = cases.map { parityCase -> String in
            let people = parityCase.people.enumerated().map { index, fields in
                SpliteaContact(id: index, fullName: fields[0], givenName: fields[1], familyName: fields[2])
            }
            return people[parityCase.target].shortName(among: people)
        }
        FileHandle.standardOutput.write(try JSONEncoder().encode(names))
    }
}
