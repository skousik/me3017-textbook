% Zero-input and zero-state responses with the Laplace transform.
% ME 3017, Unit 5. Uses the Symbolic Math Toolbox.
syms s
syms t positive
A = [0 1; -8 -6];
B = [0; 1];
x0 = [1; 0];          % initial state
a = 1;                % step size

R = inv(s*eye(2) - A);            % the resolvent (sI - A)^-1
expAt = simplify(ilaplace(R, s, t))
X = R*x0 + R*B*a/s;               % zero-input part + zero-state part
x = simplify(ilaplace(X, s, t))
